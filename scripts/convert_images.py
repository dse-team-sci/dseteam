#!/usr/bin/env python3
"""Convert jpg/png images under content/ and public/ to webp in place.

- Max width 1600 px (never upscale), quality 80.
- The original file is removed after a successful conversion.
- References in .md/.json files are updated from the old file name to the
  new .webp name.
Run from the repository root:  python3 scripts/convert_images.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SCAN_DIRS = [ROOT / "content", ROOT / "public"]
SKIP_DIRS = {".git", "node_modules", "out", ".next"}
TEXT_SUFFIXES = {".md", ".json"}
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png"}
MAX_WIDTH = 1600
QUALITY = 80


def convert_all():
    renamed = {}
    converted = 0
    for base in SCAN_DIRS:
        if not base.exists():
            continue
        for path in sorted(base.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in IMAGE_SUFFIXES:
                continue
            target = path.with_suffix(".webp")
            if target.exists():
                print(f"skip (webp already exists): {path.relative_to(ROOT)}")
                continue
            with Image.open(path) as im:
                if im.mode == "P":
                    im = im.convert("RGBA" if "transparency" in im.info else "RGB")
                if im.width > MAX_WIDTH:
                    height = round(im.height * MAX_WIDTH / im.width)
                    im = im.resize((MAX_WIDTH, height), Image.LANCZOS)
                im.save(target, "WEBP", quality=QUALITY, method=6)
            path.unlink()
            renamed[path.name] = target.name
            converted += 1
            print(f"converted: {path.relative_to(ROOT)} -> {target.name}")
    return renamed, converted


def update_references(renamed):
    if not renamed:
        return 0
    changed_files = 0
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in TEXT_SUFFIXES:
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        text = path.read_text(encoding="utf-8")
        new_text = text
        for old, new in renamed.items():
            new_text = new_text.replace(old, new)
        if new_text != text:
            path.write_text(new_text, encoding="utf-8")
            changed_files += 1
            print(f"references updated: {path.relative_to(ROOT)}")
    return changed_files


def main():
    renamed, converted = convert_all()
    changed = update_references(renamed)
    print(f"done: {converted} image(s) converted, {changed} file(s) updated")


if __name__ == "__main__":
    main()
