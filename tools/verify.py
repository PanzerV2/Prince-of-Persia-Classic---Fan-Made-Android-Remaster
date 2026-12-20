"""Independently verify the local APK, signing block, ZIP alignment and Android metadata."""

from pathlib import Path
import tempfile, hashlib, struct, zlib, zipfile, subprocess
from cryptography import x509
from cryptography.hazmat.primitives import serialization as ser
from project import APK, BASE, RUNTIME, require_base

def num(buf, idx, sz=4):
    return int.from_bytes(buf[idx:idx + sz], 'little')

def field(b):
    n = num(b, 0)
    assert n <= len(b) - 4
    return (b[4:n + 4], b[n + 4:])

def singleton(b):
    v, r = field(b)
    assert not r
    return v

def content_hash(data, p, cd, e):
    eocd = bytearray(data[e:])
    struct.pack_into('<I', eocd, 16, p)
    sections = [memoryview(data)[:p], memoryview(data)[cd:e], memoryview(eocd)]
    h = hashlib.sha256()
    count = sum(((len(piece) + 1048575) // 1048576 for piece in sections))
    h.update(struct.pack('<BI', 90, count))
    for piece in sections:
        while piece:
            x = piece[:1048576]
            piece = piece[len(x):]
            base = hashlib.sha256()
            base.update(struct.pack('<BI', 165, len(x)))
            base.update(x)
            h.update(base.digest())
    return h.digest()

def verify_v2(path):
    data = path.read_bytes()
    e = data.rindex(b'PK\x05\x06')
    assert e + 22 == len(data)
    cd = num(data, e + 16)
    assert e - cd == num(data, e + 12)
    assert data[cd - 16:cd] == b'APK Sig Block 42'
    size = num(data, cd - 24, 8)
    p = cd - size - 8
    assert num(data, p, 8) == size
    pairs = data[p + 8:cd - 24]
    assert len(pairs) == 8 + num(pairs, 0, 8) and num(pairs, 8) == 0x7109871a
    signer = singleton(singleton(pairs[12:]))
    signed, tail = field(signer)
    signature_list, tail = field(tail)
    pub = singleton(tail)
    digests, t = field(signed)
    cert_list, t = field(t)
    extra, t = field(t)
    assert not extra and t in (b'', bytes(4))
    alg = singleton(digests)
    sig = singleton(signature_list)
    assert num(alg, 0) == num(sig, 0) == 0x0103
    assert content_hash(data, p, cd, e) == singleton(alg[4:])
    cert = x509.load_der_x509_certificate(singleton(cert_list))
    public = cert.public_key()
    assert public.public_bytes(ser.Encoding.DER, ser.PublicFormat.SubjectPublicKeyInfo) == pub
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / 'key.pub'
        s = Path(tmp) / 'sign.bin'
        f.write_bytes(public.public_bytes(ser.Encoding.PEM, ser.PublicFormat.SubjectPublicKeyInfo))
        s.write_bytes(singleton(sig[4:]))
        assert subprocess.check_output(['openssl', 'dgst', '-sha256', '-verify', f, '-signature', s], input=signed).strip() == b'Verified OK'
    print(path, 'v2 content and signature verified', hashlib.sha256(data).hexdigest())
    return pub

def xml(data):
    assert num(data, 0) == 524291 and num(data, 4) == len(data)
    p = 8
    rows = []
    while p < len(data):
        code = num(data, p, 2)
        size = num(data, p + 4)
        assert size % 4 == 0 and size > 0
        if code == 1:
            n = num(data, p + 8)
            ss = []
            assert num(data, p + 12) == num(data, p + 16) == 0
            for i in range(n):
                b = p + num(data, p + 20) + num(data, p + 28 + i * 4)
                t = b + 2 + num(data, b, 2) * 2
                assert data[t:t + 2] == bytes(2) and t + 2 <= p + size
                ss.append(data[b + 2:t].decode('utf-16le'))
        elif code == 258:
            attrs = {}
            for i in range(num(data, p + 28, 2)):
                q = p + 36 + 20 * i
                name = ss[num(data, q + 4)]
                v = num(data, q + 16)
                attrs[name] = ss[v] if data[q + 15] == 3 else v
            rows.append((ss[num(data, p + 20)], attrs))
        p += size
    assert p == len(data)
    return rows

def check_dex(d):
    assert d[0:4] == b'dex\n' and len(d) == num(d, 32) and (d[12:32] == hashlib.sha1(d[32:]).digest())
    assert num(d, 8) == zlib.adler32(d[12:])
    strings = []
    for i in range(num(d, 56)):
        q = num(d, num(d, 60) + 4 * i)
        while d[q] & 128:
            q += 1
        strings.append(d[q + 1:d.index(0, q + 1)].decode())
    assert strings == sorted(strings)
    types = [strings[num(d, num(d, 68) + 4 * i)] for i in range(num(d, 64))]
    classes = [types[num(d, num(d, 100) + 32 * i)] for i in range(num(d, 96))]
    return classes
require_base()
a, b = (BASE, APK)
assert verify_v2(a) != verify_v2(b)
with zipfile.ZipFile(a) as old, zipfile.ZipFile(b) as new, open(b, 'rb') as raw:
    assert new.namelist() == old.namelist() and len(set(new.namelist())) == len(new.namelist())
    assert new.testzip() is None
    diff = []
    for info in new.infolist():
        raw.seek(info.header_offset + 26)
        q, r = struct.unpack('<HH', raw.read(4))
        assert not info.compress_type and (raw.tell() + q + r) % 4 == 0
        if new.read(info) != old.read(info.filename):
            diff.append(info.filename)
    assert set(diff) <= {'AndroidManifest.xml', 'resources.arsc', 'classes.dex'} | set(RUNTIME)
    expected = xml(old.read('AndroidManifest.xml'))
    expected[0][1].update(package='local.persia.popfast', versionName='1.4-test', versionCode=5)
    expected[2][1]['label'] = 'PoP Classic 1.4'
    expected[3][1]['name'] = 'local.persia.popfast.Game'
    assert xml(new.read('AndroidManifest.xml')) == expected
    classes = check_dex(new.read('classes.dex'))
    assert 'L' + expected[3][1]['name'].replace('.', '/') + ';' in classes
    res = new.read('resources.arsc')
    assert res[116:156].decode('utf-16le') == expected[0][1]['package'] and res[156:158] == bytes(2)
    for name, path in RUNTIME.items():
        assert new.read(name) == path.read_bytes()
    print('ZIP checked', len(new.namelist()), 'entries, 4-byte alignment, package and DEX agree, differences', diff)
    print(expected[:4])
