#!/usr/bin/env python3
"""Tests for scripts/convert_images.py.

Run: python3 scripts/test_convert_images.py   (needs Pillow)

Each test builds a small fake repository in a temporary folder, so nothing in
the real content/ or public/ is touched.
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from convert_images import Converter  # noqa: E402

ARTICLE = """---
title: {title}
cover: fengmian.jpg
images:
  - image: ./tupian1.jpg
    caption: 现场
---

正文 ![封面](fengmian.jpg) 和 <img src="tupian1.jpg">，另一篇的图 ../{other}/fengmian.jpg 不改。
"""


def make_image(path, color="red", size=(40, 30)):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.new("RGB", size, color).save(path)


class ScopedRewriteTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name).resolve()
        self.events = self.root / "content/news/events"
        for slug, other in (("2026-12-01-a", "2026-12-02-b"), ("2026-12-02-b", "2026-12-01-a")):
            folder = self.events / slug
            make_image(folder / "fengmian.jpg")
            make_image(folder / "tupian1.jpg")
            (folder / "正文.md").write_text(ARTICLE.format(title=slug, other=other), encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def read(self, rel):
        return (self.root / rel).read_text(encoding="utf-8")

    def run_converter(self, *paths):
        return Converter(self.root).run(list(paths))

    def test_only_the_converted_article_is_rewritten(self):
        a = "content/news/events/2026-12-01-a"
        b = "content/news/events/2026-12-02-b"
        before_b = self.read(f"{b}/正文.md")

        converted, changed = self.run_converter(f"{a}/fengmian.jpg", f"{a}/tupian1.jpg")

        self.assertEqual(converted, 2)
        self.assertEqual({p.relative_to(self.root).as_posix() for p in changed}, {f"{a}/正文.md"})
        text_a = self.read(f"{a}/正文.md")
        self.assertIn("cover: fengmian.webp", text_a)
        self.assertIn("image: ./tupian1.webp", text_a)
        self.assertIn("![封面](fengmian.webp)", text_a)
        self.assertIn('<img src="tupian1.webp">', text_a)
        # A path into the other article is a different file and stays as it is.
        self.assertIn("../2026-12-02-b/fengmian.jpg", text_a)
        self.assertFalse((self.root / a / "fengmian.jpg").exists())
        self.assertTrue((self.root / a / "fengmian.webp").exists())

        # Article B still has its real fengmian.jpg and its text is untouched.
        self.assertEqual(self.read(f"{b}/正文.md"), before_b)
        self.assertTrue((self.root / b / "fengmian.jpg").exists())
        self.assertFalse((self.root / b / "fengmian.webp").exists())

    def test_replacing_an_existing_webp(self):
        a = self.root / "content/news/events/2026-12-01-a"
        make_image(a / "fengmian.webp", color="blue", size=(20, 20))
        make_image(a / "fengmian.jpg", color="green", size=(2000, 1000))

        self.run_converter("content/news/events/2026-12-01-a/fengmian.jpg")

        self.assertFalse((a / "fengmian.jpg").exists(), "no orphaned jpg may be left behind")
        with Image.open(a / "fengmian.webp") as im:
            self.assertEqual(im.size, (1600, 800))  # the new upload, resized
        self.assertIn("cover: fengmian.webp", (a / "正文.md").read_text(encoding="utf-8"))

    def test_webp_uploaded_in_the_same_push_is_kept(self):
        a = self.root / "content/news/events/2026-12-01-a"
        make_image(a / "fengmian.webp", color="blue", size=(20, 20))

        self.run_converter(
            "content/news/events/2026-12-01-a/fengmian.jpg",
            "content/news/events/2026-12-01-a/fengmian.webp",
        )

        self.assertFalse((a / "fengmian.jpg").exists())
        with Image.open(a / "fengmian.webp") as im:
            self.assertEqual(im.size, (20, 20))  # the uploader's own webp

    def test_chinese_and_encoded_names(self):
        a = self.root / "content/news/events/2026-12-01-a"
        make_image(a / "现场 1.png")
        (a / "正文.md").write_text("![x](<现场 1.png>) ![y](%E7%8E%B0%E5%9C%BA%201.png) 另一个现场 1.png", encoding="utf-8")

        self.run_converter("content/news/events/2026-12-01-a/现场 1.png")

        self.assertEqual(
            (a / "正文.md").read_text(encoding="utf-8"),
            "![x](<现场 1.webp>) ![y](%E7%8E%B0%E5%9C%BA%201.webp) 另一个现场 1.png",
        )


class PublicImageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name).resolve()
        make_image(self.root / "public/assets/uploads/x.png")
        make_image(self.root / "public/members/x.png")
        (self.root / "app").mkdir()
        (self.root / "app/saved-content.json").write_text(json.dumps({
            "photo": "/assets/uploads/x.png", "other": "/members/x.png",
        }), encoding="utf-8")
        md = self.root / "content/pages/about.md"
        md.parent.mkdir(parents=True)
        md.write_text("![](/assets/uploads/x.png) ![](x.png)", encoding="utf-8")
        (self.root / "app/page.tsx").write_text('<img src="/members/x.png" />', encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def test_only_the_site_path_is_rewritten(self):
        converted, _ = Converter(self.root).run(["public/assets/uploads/x.png"])

        self.assertEqual(converted, 1)
        data = json.loads((self.root / "app/saved-content.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"photo": "/assets/uploads/x.webp", "other": "/members/x.png"})
        self.assertEqual((self.root / "content/pages/about.md").read_text(encoding="utf-8"),
                         "![](/assets/uploads/x.webp) ![](x.png)")

    def test_image_used_in_code_is_left_alone(self):
        converted, _ = Converter(self.root).run(["public/members/x.png"])

        self.assertEqual(converted, 0)
        self.assertTrue((self.root / "public/members/x.png").exists())
        self.assertFalse((self.root / "public/members/x.webp").exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
