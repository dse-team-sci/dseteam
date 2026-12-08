import { randomUUID } from "node:crypto";
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadNews } from "./news-library.mjs";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "out");

await stat(path.join(out, "index.html"));

// 旧站 .htm 新闻地址现为跳转页；保留为文件，避免 Pages 将它识别为目录。
const { records } = loadNews({ root });
const newsFiles = records.filter(record => record.article.status !== "draft")
  .flatMap(record => record.legacyPaths.map(item => path.join(out, ...item.path.split("/").filter(Boolean))));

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
console.log(`静态导出已保留 ${newsFiles.length} 个旧站 .htm 新闻地址（跳转到 /news/ 新网址）。`);
