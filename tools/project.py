"""Local paths and the fixed input format shared by the build and verifier."""

import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "input" / "PoP-Classic-1.3-test.apk"
BASE_SHA256 = "bc0b4cfc6c06382c218d8dc85a2092e69f463bbb13986cb2992c489560730d39"
OUT = ROOT / "out"
APK = OUT / "PoP-Classic-1.4-test.apk"
RUNTIME = {
    "assets/" + name: ROOT / "runtime" / name
    for name in ("cpu.js", "gl.js", "index.html", "platform.js", "play.js", "ports.js")
}


def require_base():
    if not __debug__:
        raise SystemExit("Run Python without -O so validation checks remain enabled.")
    if not BASE.is_file():
        raise SystemExit(f"Place the local 1.3 test APK at {BASE} first.")
    with BASE.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != BASE_SHA256:
            raise SystemExit("Unexpected base APK. This build requires the 1.3 test package.")
