#!/usr/bin/env python3
"""Convert the given jpg/png images to webp in place.

Usage: python3 scripts/convert_images.py <changed file> [<changed file> ...]

The workflow passes every file the push added or modified under content/ and
public/. Only jpg/jpeg/png files under content/ or public/ are converted; the
other paths (for example a .webp uploaded in the same push) only inform the
replacement rule below. Max width 1600 px (never upscale), quality 80. The
original file is removed after a successful conversion.

References are rewritten only where they point at the converted file:

* content/** image (a news photo): the .md/.json files of the same article
  folder (content/news/<category>/<slug>/, sub-folders included) are rewritten
  where they reference the image by its path relative to that file, e.g.
  ``fengmian.jpg`` or ``./fengmian.jpg``. Another article that also has a
  ``fengmian.jpg`` is left alone. An image directly in a category folder (or
  elsewhere in content/) only affects the .md/.json files next to it.
* public/** image: only the site path ``/<path under public>`` (e.g.
  ``/assets/uploads/x.png``) is rewritten, in app/saved-content.json and
  content/**/*.md. If the site path also appears in code (app/, scripts/, ...)
  the image is left unconverted with a warning, so the site does not break.

When <name>.webp already exists next to the uploaded <name>.jpg/.png:

* if that .webp was also added or changed by the same push, the uploader
  supplied the webp themselves: the webp is kept and the jpg/png is removed;
* otherwise the push is a replacement of an existing photo: the new jpg/png is
  converted over the old webp, then removed.

Either way no orphaned jpg/png is left behind (it would otherwise be shown as
an extra photo at the end of the article), and references to the jpg/png are
pointed at the .webp. If two uploads of one push map to the same .webp (e.g.
a.jpg and a.png), the second one is left unconverted with a warning.
"""
import os
import re
import sys
from pathlib import Path
from urllib.parse import quote

from PIL import Image

DEFAULT_ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", "node_modules", "out", ".next"}
TEXT_SUFFIXES = {".md", ".json"}
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png"}
CODE_SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".css", ".html"}
MAX_WIDTH = 1600
QUALITY = 80

# A reference starts the file name / path: nothing path-like may precede it
# (``other/fengmian.jpg`` is a different file than ``fengmian.jpg``) and
# nothing path-like may follow it (``fengmian.jpg.bak``).
BEFORE = r"""(?<![^\s"'(<\[=:：,])"""
AFTER = r"(?![\w.\-%/])"


def warn(message):
    prefix = "::warning::" if os.environ.get("GITHUB_ACTIONS") else "warning: "
    print(prefix + message)


def walk(directory, suffixes, recursive=True):
    if not directory.is_dir():
        return []
    paths = directory.rglob("*") if recursive else directory.iterdir()
    return sorted(
        p for p in paths
        if p.is_file() and p.suffix.lower() in suffixes
        and not any(part in SKIP_DIRS for part in p.relative_to(directory).parts)
    )


def reference_forms(reference):
    forms = [reference]
    encoded = quote(reference, safe="/")
    if encoded != reference:
        forms.append(encoded)
    return forms


def replace_references(text, old, new):
    """Replace path ``old`` by ``new`` (plain or percent-encoded) at reference boundaries.

    ``old`` and ``new`` differ only in the ASCII suffix, so both need encoding or neither.
    """
    for old_form, new_form in zip(reference_forms(old), reference_forms(new)):
        pattern = re.compile(BEFORE + r"(\./)?" + re.escape(old_form) + AFTER)
        text = pattern.sub(lambda m: (m.group(1) or "") + new_form, text)
    return text


class Converter:
    def __init__(self, root=DEFAULT_ROOT):
        self.root = Path(root).resolve()
        self.content = self.root / "content"
        self.news = self.content / "news"
        self.public = self.root / "public"

    def rel(self, path):
        return path.relative_to(self.root).as_posix()

    # ---------- where an image may be referenced ----------

    def article_scope(self, image):
        """Text files that may reference a content/ image, relative to their own folder."""
        try:
            parts = image.relative_to(self.news).parts
        except ValueError:
            parts = ()
        if len(parts) >= 3:  # content/news/<category>/<slug>/...
            return walk(self.news / parts[0] / parts[1], TEXT_SUFFIXES)
        return walk(image.parent, TEXT_SUFFIXES, recursive=False)

    def public_scope(self):
        files = [self.root / "app" / "saved-content.json"]
        files += walk(self.content, {".md"})
        return [f for f in files if f.is_file()]

    def site_path(self, image):
        return "/" + image.relative_to(self.public).as_posix()

    def code_references(self, site_path):
        hits = []
        for path in walk(self.root, CODE_SUFFIXES):
            top = path.relative_to(self.root).parts[0]
            if top in {"public", "content"}:
                continue
            if site_path in path.read_text(encoding="utf-8", errors="ignore"):
                hits.append(self.rel(path))
        return hits

    # ---------- conversion ----------

    def write_webp(self, source, target):
        with Image.open(source) as im:
            if im.mode == "P":
                im = im.convert("RGBA" if "transparency" in im.info else "RGB")
            elif im.mode not in {"RGB", "RGBA"}:
                im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
            if im.width > MAX_WIDTH:
                height = round(im.height * MAX_WIDTH / im.width)
                im = im.resize((MAX_WIDTH, height), Image.LANCZOS)
            im.save(target, "WEBP", quality=QUALITY, method=6)

    def convert_one(self, path, pushed, produced):
        target = path.with_suffix(".webp")
        if target in produced:
            warn(f"{self.rel(path)} left unconverted: {target.name} was already made from another upload in this push")
            return False
        if path.is_relative_to(self.public):
            hits = self.code_references(self.site_path(path))
            if hits:
                warn(f"{self.rel(path)} left unconverted: {self.site_path(path)} is used in {', '.join(hits)}")
                return False
        if target.exists() and target in pushed:
            print(f"kept uploaded {self.rel(target)}; removed duplicate {path.name}")
        else:
            verb = "replaced" if target.exists() else "converted"
            self.write_webp(path, target)
            print(f"{verb}: {self.rel(path)} -> {target.name}")
        path.unlink()
        produced.add(target)
        return True

    def update_references(self, image, target):
        if image.is_relative_to(self.public):
            pairs = [(f, self.site_path(image), self.site_path(target)) for f in self.public_scope()]
        else:
            pairs = []
            for f in self.article_scope(image):
                old = Path(os.path.relpath(image, f.parent)).as_posix()
                new = Path(os.path.relpath(target, f.parent)).as_posix()
                pairs.append((f, old, new))
        changed = set()
        for f, old, new in pairs:
            text = f.read_text(encoding="utf-8")
            new_text = replace_references(text, old, new)
            if new_text != text:
                f.write_text(new_text, encoding="utf-8")
                changed.add(f)
                print(f"references updated: {self.rel(f)} ({old} -> {new})")
        return changed

    def run(self, candidates):
        resolved = []
        for item in candidates:
            path = Path(item)
            path = (path if path.is_absolute() else self.root / path).resolve()
            resolved.append(path)
        pushed = {p for p in resolved if p.suffix.lower() == ".webp"}
        produced = set()
        converted = 0
        changed = set()
        for path in resolved:
            if path.suffix.lower() not in IMAGE_SUFFIXES or not path.is_file():
                continue
            if not (path.is_relative_to(self.content) or path.is_relative_to(self.public)):
                continue
            if self.convert_one(path, pushed, produced):
                converted += 1
                changed |= self.update_references(path, path.with_suffix(".webp"))
        print(f"done: {converted} image(s) converted, {len(changed)} file(s) updated")
        return converted, changed


def main(argv):
    Converter().run(argv)


if __name__ == "__main__":
    main(sys.argv[1:])
