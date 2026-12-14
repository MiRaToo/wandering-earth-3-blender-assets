"""Download selected release files. Run with Python 3.10+ from the project folder."""
from __future__ import annotations
import argparse
import hashlib
from http.client import HTTPException
import json
from pathlib import Path
import re
import sys
import time
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
REPOSITORY = "MiRaToo/wandering-earth-3-blender-assets"
KINDS = {"all": {"scene", "study", "glb"}, "blender": {"scene", "study"},
         "scenes": {"scene"}, "studies": {"study"}, "glb": {"glb"}}


def load_manifest():
    info = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    version = info["version"]
    if info["repository"] != REPOSITORY or not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Unexpected repository or release")
    rows = info["assets"]
    prefix = f"https://github.com/{REPOSITORY}/releases/download/v{version}/"
    names = set()
    for row in rows:
        name = row["file"]
        if (not re.fullmatch(r"[a-zA-Z0-9.-]+\.(blend|glb|zip)", name) or
                row["url"] != prefix + name or name.casefold() in names or
                not re.fullmatch(r"[a-f0-9]{64}", row["sha256"]) or row["bytes"] <= 0):
            raise ValueError("Invalid release record")
        names.add(name.casefold())
    return rows


def select(rows, keys):
    want = set()
    for key in keys:
        key = key.casefold()
        hit = {i for i, v in enumerate(rows)
               if v["kind"] in KINDS.get(key, set()) or key in (v["id"].casefold(), v["file"].casefold())}
        if not hit:
            raise ValueError(f"Unknown ID: {key}. Try --list.")
        want.update(hit)
    return [v for i, v in enumerate(rows) if i in want]


def matches(path, row):
    if path.is_symlink() or not path.is_file() or path.stat().st_size != row["bytes"]:
        return False
    checksum = hashlib.sha256()
    with path.open("rb") as src:
        for block in iter(lambda: src.read(1 << 20), b""):
            checksum.update(block)
    return checksum.hexdigest() == row["sha256"]


def get(row, folder, verify_only):
    path = folder / row["file"]
    if matches(path, row):
        return "verified"
    if verify_only:
        raise ValueError("missing file or checksum mismatch")
    if path.is_symlink() or path.exists():
        raise ValueError("different file at destination, use a new folder")
    part = path.with_name("." + path.name + "." + row["sha256"][:12] + ".part")
    if part.is_symlink() or (part.exists() and (not part.is_file() or part.stat().st_nlink != 1)):
        raise ValueError("unsafe temporary file")
    for attempt in range(4):
        offset = part.stat().st_size if part.exists() else 0
        if offset == row["bytes"] and matches(part, row):
            break
        if offset >= row["bytes"]:
            raise ValueError(f"invalid partial download, move {part.name} before retrying")
        headers = {"User-Agent": "AntsAssetDownloader/1.0"}
        if offset:
            headers["Range"] = f"bytes={offset}-"
        try:
            with urlopen(Request(row["url"], headers=headers), timeout=120) as response:
                resume = response.status == 206
                if resume and not response.headers.get("Content-Range", "").startswith(f"bytes {offset}-"):
                    raise ValueError("unexpected range")
                if not resume and response.status != 200:
                    raise ValueError(f"HTTP {response.status}")
                n = offset if resume else 0
                with part.open("ab" if resume else "wb") as out:
                    for block in iter(lambda: response.read(1 << 20), b""):
                        n += len(block)
                        if n > row["bytes"]:
                            raise ValueError("download exceeds expected size")
                        out.write(block)
            if n == row["bytes"]:
                break
        except (OSError, HTTPException):
            if attempt == 3:
                raise
        time.sleep(2 ** attempt)
    if not matches(part, row):
        raise ValueError("incomplete download or checksum mismatch")
    if path.is_symlink() or path.exists():
        raise ValueError("destination changed during download")
    part.rename(path)
    return "downloaded"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*", help="IDs, file names, or blender/scenes/studies/glb/all")
    parser.add_argument("--list", action="store_true", help="show selected files without downloading")
    parser.add_argument("--verify", action="store_true", help="check local files only, specify IDs or a group")
    parser.add_argument("--output", type=Path, default=Path("downloads"))
    args = parser.parse_args()
    if args.verify and not args.ids:
        parser.error("--verify requires IDs or a group, e.g. --verify all")
    try:
        rows = load_manifest()
        chosen = select(rows, args.ids) if args.ids else rows
    except ValueError as exc:
        parser.error(str(exc))
    if args.list or not args.ids:
        for v in chosen:
            print(f"{v['file']:28} {v['bytes']/2**20:7.1f} MiB   {v['title']}")
        return 0
    if not args.verify:
        args.output.mkdir(parents=True, exist_ok=True)
    failed = 0
    for i, row in enumerate(chosen, 1):
        print(f"[{i}/{len(chosen)}] {row['file']}", end="  ", flush=True)
        try:
            print(get(row, args.output, args.verify))
        except (OSError, HTTPException, ValueError) as exc:
            print(exc, file=sys.stderr)
            failed += 1
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
