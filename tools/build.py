"""Build the 1.4 Android test package using a local 1.3 shell and game data."""
import datetime as dt
import getpass
import hashlib
import os
import struct
import tempfile
import zipfile
import zlib
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import serialization as ser, hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID
from project import APK, BASE, OUT, RUNTIME, require_base
orig = 'local.persia.classic'
new = 'local.persia.popfast'
assert len(orig) == len(new)

def u16(n):
    return struct.pack('<H', n)

def u32(n):
    return struct.pack('<I', n)

def u64(n):
    return struct.pack('<Q', n)

def u16at(b, p):
    return struct.unpack_from('<H', b, p)[0]

def u32at(b, p):
    return struct.unpack_from('<I', b, p)[0]

def lp(x):
    return u32(len(x)) + x

def utf16(s):
    return s.encode('utf-16le')

def manifest(b):
    # All strings are short UTF16 and the pool is unstyled and unsorted.
    assert u16at(b, 0) == 3 and u16at(b, 8) == 1 and (u16at(b, 10) == 28) and (b[20:28] == bytes(8))
    size, n, offset = (u32at(b, 12), u32at(b, 16), u32at(b, 28))
    assert offset == 28 + 4 * n
    strings = []
    for j in range(n):
        pos = 8 + offset + u32at(b, 36 + 4 * j)
        strings.append(b[pos + 2:pos + 2 + 2 * u16at(b, pos)].decode('utf-16le'))
    names = {orig: new, orig + '.Game': new + '.Game', '1.3-test': '1.4-test', 'PoP Classic': 'PoP Classic 1.4'}
    assert set(names) <= set(strings)
    remapped = [names.get(s, s) for s in strings]
    offsets = data = b''
    for s in remapped:
        offsets += u32(len(data))
        data += u16(len(s)) + utf16(s) + bytes(2)
    data += bytes(-len(data) % 4)
    pool = b[8:12] + u32(offset + len(data)) + b[16:36] + offsets + data
    result = bytearray(b[:8] + pool + b[8 + size:])
    result[4:8] = u32(len(result))
    p = 8 + len(pool)
    count = 0
    while p < len(result):
        if u16at(result, p) == 258 and strings[u32at(result, p + 20)] == 'manifest':
            for j in range(u16at(result, p + 28)):
                q = p + 16 + u16at(result, p + 24) + u16at(result, p + 26) * j
                if strings[u32at(result, q + 4)] == 'versionCode':
                    assert result[q + 15] == 16 and u32at(result, q + 16) == 4
                    result[q + 16:q + 20] = u32(5)
                    count += 1
        p += u32at(result, p + 4)
    assert count == 1 and p == len(result)
    return bytes(result)

def dex(d):
    target = orig.replace('.', '/').encode()
    assert d.count(target) == 1
    d = bytearray(d.replace(target, new.replace('.', '/').encode()))
    d[12:32] = hashlib.sha1(d[32:]).digest()
    d[8:12] = u32(zlib.adler32(d[12:]))
    return bytes(d)

def write_apk(staging):
    with zipfile.ZipFile(BASE) as z, zipfile.ZipFile(staging, 'w', zipfile.ZIP_STORED) as out:
        for i in z.infolist():
            name = i.filename
            d = z.read(i)
            if name == 'AndroidManifest.xml':
                d = manifest(d)
            elif name == 'classes.dex':
                d = dex(d)
            elif name == 'resources.arsc':
                assert d.count(utf16(orig)) == 1
                d = d.replace(utf16(orig), utf16(new))
            elif name in RUNTIME:
                d = RUNTIME[name].read_bytes()
            info = zipfile.ZipInfo(name, i.date_time)
            pad = -(out.fp.tell() + 30 + len(name.encode())) % 4
            if pad:
                info.extra = struct.pack('<HH', 0xCAFE, pad) + bytes(pad)
            out.writestr(info, d)

def identity():
    # A maintainer can use an existing identity without copying it into the checkout.
    if 'POP_KEYSTORE' in os.environ:
        path = Path(os.environ['POP_KEYSTORE']).expanduser()
        password = getpass.getpass('PKCS#12 password: ').encode()
        key, cert, _ = pkcs12.load_key_and_certificates(path.read_bytes(), password)
        if not isinstance(key, rsa.RSAPrivateKey) or not cert:
            raise ValueError('Expected an RSA signing key and certificate')
        if cert.public_key().public_numbers() != key.public_key().public_numbers():
            raise ValueError('The signing key and certificate do not match')
        return (key, cert)
    directory = Path.home() / '.pop-classic' / 'development'
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    priv = directory / 'popfast.pem'
    cer = directory / 'popfast.crt'
    if priv.exists() != cer.exists():
        raise SystemExit('Incomplete development identity. Restore the missing file.')
    if priv.exists():
        key = ser.load_pem_private_key(priv.read_bytes(), None)
        cert = x509.load_pem_x509_certificate(cer.read_bytes())
    else:
        key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
        name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'PoP Classic personal build 1.4')])
        cert = x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(dt.datetime(2025, 1, 1, tzinfo=dt.timezone.utc)).not_valid_after(dt.datetime(2066, 12, 31, tzinfo=dt.timezone.utc)).sign(key, hashes.SHA256())
        with priv.open('xb') as f:
            f.write(key.private_bytes(ser.Encoding.PEM, ser.PrivateFormat.PKCS8, ser.NoEncryption()))
        with cer.open('xb') as f:
            f.write(cert.public_bytes(ser.Encoding.PEM))
    assert cert.public_key().public_numbers() == key.public_key().public_numbers()
    return (key, cert)

def sign(staging, product):
    """Sign the three pre-signing ZIP regions using APK Signature Scheme v2."""
    key, cert = identity()
    data = staging.read_bytes()
    assert data[-22:-18] == b'PK\x05\x06' and data[-2:] == bytes(2)
    cd = u32at(data, len(data) - 6)
    assert data[cd:cd + 4] == b'PK\x01\x02'
    parts = (memoryview(data)[:cd], memoryview(data)[cd:-22], memoryview(data)[-22:])

    def H(b):
        return hashlib.sha256(b).digest()
    chunks = [H(b'\xa5' + lp(sec[i:i + 1048576].tobytes())) for sec in parts for i in range(0, len(sec), 1048576)]
    digest = H(b'Z' + u32(len(chunks)) + b''.join(chunks))
    alg = u32(0x0103)
    signed = lp(lp(alg + lp(digest))) + lp(lp(cert.public_bytes(ser.Encoding.DER))) + lp(b'')
    signature = key.sign(signed, padding.PKCS1v15(), hashes.SHA256())
    pub = key.public_key().public_bytes(ser.Encoding.DER, ser.PublicFormat.SubjectPublicKeyInfo)
    signer = lp(signed) + lp(lp(alg + lp(signature))) + lp(pub)
    pair = u32(0x7109871a) + lp(lp(signer))
    pair = u64(len(pair)) + pair
    length = u64(len(pair) + 24)
    block = length + pair + length + b'APK Sig Block 42'
    assert not product.exists()
    with product.open('xb') as f:
        f.write(parts[0])
        f.write(block)
        f.write(parts[1])
        f.write(data[-22:-6] + u32(cd + len(block)) + data[-2:])

def main():
    os.umask(0o077)
    require_base()
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:
        staging = Path(tmp) / 'unsigned.zip'
        product = Path(tmp) / APK.name
        write_apk(staging)
        sign(staging, product)
        product.replace(APK)
    print(f'Built {APK} ({APK.stat().st_size} bytes)')
if __name__ == '__main__':
    main()
