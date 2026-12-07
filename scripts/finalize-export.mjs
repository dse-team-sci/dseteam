import { randomUUID } from "node:crypto";
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "out");
const content = JSON.parse(await readFile(path.join(root, "app/saved-content.json"), "utf8"));
const categories = { events: "1011", updates: "1012" };

await stat(path.join(out, "index.html"));

// 保留线上新闻的 .htm 文件地址，避免 Pages 将它识别为目录。
const newsFiles = [];
for (const archive of content.archives) {
  const category = categories[archive.slug];
  if (!category) continue;
  for (const article of archive.newsArticles) {
    if (article.status === "draft") continue;
    const key = archive.slug + ":" + encodeURIComponent(article.id);
    const number = content.newsRoutes?.[key];
    if (typeof number !== "string" || !/^[1-9][0-9]*$/.test(number)) {
      throw new Error("公开新闻缺少线上编号 " + key);
    }
    const file = path.join(out, "info", category, number + ".htm");
    newsFiles.push(file);
  }
}

if (new Set(newsFiles).size !== newsFiles.length) throw new Error("发现重复的 .htm 新闻地址");
for (const file of newsFiles) {
  const node = await stat(file);
  if (node.isFile()) continue;
  const html = await readFile(path.join(file, "index.html"));
  const stagedFile = file + "-" + randomUUID() + ".tmp";
  const stagedDirectory = stagedFile + "-route";

  await writeFile(stagedFile, html, { flag: "wx" });
  try {
    await rename(file, stagedDirectory);
    try {
      await rename(stagedFile, file);
    } catch (error) {
      await rename(stagedDirectory, file);
      throw error;
    }
    await rm(stagedDirectory, { recursive: true });
  } finally {
    await rm(stagedFile, { force: true });
  }
}

await writeFile(path.join(out, ".nojekyll"), "");
console.log(`静态导出已保留 ${newsFiles.length} 个原始 .htm 新闻地址。`);
