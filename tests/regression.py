"""Replay the local APK pair, compare frame state, and check guard collisions."""

import argparse
import base64
import concurrent.futures
import json
from pathlib import Path
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile
import zlib

ROOT = Path(__file__).resolve().parents[1]
RUNNER = ROOT / "tests" / "runner.cjs"
sys.path.insert(0, str(ROOT / "tools"))
from project import APK, BASE, OUT, require_base


def maps():
    """Load only the marker positions needed for the comparison from the local data."""
    levels = {}
    with zipfile.ZipFile(BASE) as archive:
        for name in archive.namelist():
            if not name.startswith("assets/bank/"):
                continue
            body = archive.read(name).split(b"Object.assign(bank,", 1)[1][:-2]
            for asset, (compressed, data) in json.loads(body).items():
                if not asset.endswith(".tmx") or "front" in asset.lower():
                    continue
                number = int(Path(asset).stem.split("_")[-1])
                raw = base64.b64decode(data)
                root = ET.fromstring(zlib.decompress(raw) if compressed else raw)
                groups = {
                    group.get("name"): [obj.attrib for obj in group.findall("object")]
                    for group in root.findall("objectgroup")
                    if group.get("name") in {"Enemy", "game_objects"}
                }
                levels[number] = {
                    "w": int(root.get("width")) * 96,
                    "h": int(root.get("height")) * 96,
                    "g": groups,
                }
    assert set(levels) == set(range(1, 15))
    return json.dumps(levels)


def replay(apk, level, scenario):
    dest = OUT / apk.stem
    subprocess.run(
        ["node", RUNNER, apk, dest, str(level), scenario], check=True, cwd=ROOT
    )
    tag = "tour" if scenario == "guards" else scenario
    return json.loads((dest / f"{tag}{level}.json").read_text())


def state(frame):
    return {k: v for k, v in frame.items() if k not in {"ms", "sl", "ops"}}


def compare(level, scenario="tour"):
    old = replay(BASE, level, scenario)
    new = replay(APK, level, "guards" if scenario == "tour" else scenario)
    assert len(old) == len(new) > 0
    for a, b in zip(old, new):
        if state(a) != state(b):
            raise AssertionError(f"Level {level}, frame {a['f']} differs")
    if level == 2:
        assert sum(x["ops"] > 1200000 for x in new) < sum(x["ops"] > 1200000 for x in old)
    return len(new)


def check_level(level):
    frames = compare(level)
    data = json.loads((OUT / APK.stem / f"guards{level}.json").read_text())
    assert data["tests"] and all(t["fast"] <= 1200000 for t in data["tests"])
    return frames, len(data["tests"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all", action="store_true", help="Run all 14 openings")
    parser.add_argument("--jobs", type=int, default=1, help="Parallel level replays")
    args = parser.parse_args()
    require_base()
    subprocess.run([sys.executable, ROOT / "tools" / "verify.py"], check=True)
    metadata = maps()
    for package in (BASE, APK):
        dest = OUT / package.stem
        dest.mkdir(exist_ok=True)
        (dest / "maps.json").write_text(metadata)
    levels = range(1, 15) if args.all else [2]
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
        results = list(pool.map(check_level, levels))
    print(sum(f for f, _ in results), "frames matched across", len(results), "level(s)")
    print(sum(t for _, t in results), "guard comparisons passed")
    replay(APK, 1, "fresh")
    print(compare(2, "vary"), "frames matched with uneven timing")


if __name__ == "__main__":
    main()
