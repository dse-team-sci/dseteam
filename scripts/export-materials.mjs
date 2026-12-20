// 按网站栏目导出已发布的文字、图片及附件，生成分类资料 ZIP。
// 用法：npm run export:materials [-- --output <目录>]
import { execFileSync } from "node:child_process";
import { readFile, mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { buildContentExport, exportIndexEntries } from "./materials/content-export.mjs";
import { isNewsArchive, loadNews, newsDirectory, newsMediaPrefix } from "./news-library.mjs";
import { writeZipFile, zipSize } from "./materials/zip.mjs";

// 错误只输出说明，便于在 Actions 日志中阅读。
process.setUncaughtExceptionCaptureCallback(error => {
  console.error("导出失败：" + (error instanceof Error ? error.message : String(error)));
  process.exit(1);
});

const root = path.resolve(import.meta.dirname, "..");
const publicRoot = path.join(root, "public");
const contentRoot = path.join(root, "content");
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_PACKAGE_BYTES = 512 * 1024 * 1024;

function parseArguments(argv) {
  let output = path.join(root, "materials-export");
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] === "--output" && argv[index + 1]) output = path.resolve(argv[++index]);
    else if (argv[index].startsWith("--output=")) output = path.resolve(argv[index].slice("--output=".length));
    else throw new Error("未知参数：" + argv[index] + "\n用法：npm run export:materials [-- --output <目录>]");
  }
  return { output };
}

// 与 app/content.ts 的读取规则一致：markdownFile 指向 content/ 下的 .md 文件。
async function readMarkdown(file) {
  const segments = file.split("/");
  if (!file.endsWith(".md") || segments.some(segment => !segment || segment === "." || segment === ".." || segment.includes("\\"))) {
    throw new Error(`Markdown 文件路径无效 ${file}`);
  }
  return readFile(path.join(contentRoot, ...segments), "utf8");
}

async function restoreMarkdown(value) {
  if (Array.isArray(value)) return Promise.all(value.map(restoreMarkdown));
  if (!value || typeof value !== "object") return value;
  const entries = Object.entries(value);
  if (entries.length === 1 && entries[0][0] === "markdownFile" && typeof entries[0][1] === "string") return readMarkdown(entries[0][1]);
  return Object.fromEntries(await Promise.all(entries.map(async ([key, child]) => [key, await restoreMarkdown(child)])));
}

// 与 app/content.ts 的 getSiteContent 一致：新闻栏目读取 content/news/ 下的稿件文件夹，其他栏目沿用 saved-content.json。
async function loadSiteContent() {
  const stored = JSON.parse(await readFile(path.join(root, "app/saved-content.json"), "utf8"));
  const content = await restoreMarkdown(stored);
  const news = loadNews({ root, content: stored });
  if (news.problems.length) throw new Error("新闻稿需要修改：\n" + news.problems.join("\n"));
  const archives = await Promise.all(content.archives.map(async archive => ({
    ...archive,
    newsArticles: isNewsArchive(archive)
      ? news.records.filter(record => record.category === archive.slug).map(record => record.article)
      : await Promise.all(archive.newsArticles.map(async article => {
        if (article.status === "draft") return { ...article, body: "" };
        const file = `news/${encodeURIComponent(archive.slug)}/${encodeURIComponent(article.id)}.md`;
        const body = await readMarkdown(file);
        if (!body.trim()) throw new Error(`新闻 Markdown 正文为空 ${file}`);
        return { ...article, body };
      })),
  })));
  return { ...content, archives };
}

// 新闻素材的网址 /assets/news/… 在构建时才复制到 public/，导出时直接读取稿件文件夹里的原文件。
const newsMediaPath = newsMediaPrefix.replace(/^\//, "") + "/";
function sourceFile(local) {
  if (local.startsWith(newsMediaPath)) return path.join(root, newsDirectory, ...local.slice(newsMediaPath.length).split("/"));
  return path.join(publicRoot, ...local.split("/"));
}
function displayPath(local) {
  return path.relative(root, sourceFile(local)).split(path.sep).join("/");
}

function revision() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const dirty = execFileSync("git", ["status", "--porcelain", "--", "app/saved-content.json", "app/data", "content", "public"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return dirty ? `${commit}（含未提交的内容修改）` : commit;
  } catch {
    return "未知";
  }
}

function megabytes(bytes) { return (bytes / 1024 / 1024).toFixed(1) + " MB"; }

const { output } = parseArguments(process.argv.slice(2));
const exportedAt = new Date();
const plan = buildContentExport(await loadSiteContent(), revision());

// 先核对全部站内资源，再开始写包。
const problems = [];
const sizes = new Map();
for (const file of plan.files) {
  if (file.bytes) continue;
  let size = sizes.get(file.local);
  if (size === undefined) {
    try {
      const node = await stat(sourceFile(file.local));
      size = node.isFile() ? node.size : -1;
    } catch {
      size = -1;
    }
    sizes.set(file.local, size);
  }
  const where = `（${file.category} · ${file.title}）`;
  if (size < 0) problems.push(`站内文件不存在：${displayPath(file.local)}${where}`);
  else if (size === 0) problems.push(`文件为空：${displayPath(file.local)}${where}`);
  else if (size > MAX_FILE_BYTES) problems.push(`单个文件超过 20 MB：${displayPath(file.local)}${where}`);
  file.size = size;
}
if (problems.length) throw new Error("以下资源无法导出，请修正后重试：\n" + [...new Set(problems)].join("\n"));

const indexEntries = exportIndexEntries(plan, exportedAt);
const size = zipSize([...indexEntries.map(entry => ({ name: entry.name, size: entry.bytes.length })), ...plan.files.map(file => ({ name: file.path, size: file.size }))]);
if (indexEntries.length + plan.files.length > 65535 || size > MAX_PACKAGE_BYTES) {
  throw new Error(`分类资料包为 ${megabytes(size)}，超过 512 MB 上限（包含各条目的图片副本），请整理附件后重新导出。`);
}

async function* archiveEntries() {
  yield* indexEntries;
  for (const file of plan.files) {
    if (file.bytes) { yield { name: file.path, bytes: file.bytes }; continue; }
    const bytes = await readFile(sourceFile(file.local));
    if (bytes.length !== file.size) throw new Error("导出期间文件大小发生变化，请重新导出：" + displayPath(file.local));
    yield { name: file.path, bytes };
  }
}

const local = new Date(exportedAt.getTime() - exportedAt.getTimezoneOffset() * 60_000);
const timestamp = local.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const target = path.join(output, `research-site-materials-${timestamp}.zip`);
const staged = target + ".partial";
await mkdir(output, { recursive: true });
try {
  await writeZipFile(staged, archiveEntries(), exportedAt);
  const written = (await stat(staged)).size;
  if (written !== size) throw new Error(`资料包大小与预计不符（${written} ≠ ${size}）`);
  await rename(staged, target);
} catch (error) {
  await rm(staged, { force: true });
  throw error;
}

const texts = plan.files.filter(file => file.bytes).length;
const images = plan.documents.flatMap(item => item.assets).filter(asset => asset.kind === "图片" && !asset.external).length;
const attachments = plan.documents.flatMap(item => item.assets).filter(asset => asset.kind === "附件" && !asset.external).length;
const external = plan.documents.flatMap(item => item.assets).filter(asset => asset.external).length;
console.log(`已导出 ${plan.categories.length} 个类别：${texts} 条文字、${images} 张图片、${attachments} 个附件，另有 ${external} 个站外资源仅保留链接。`);
console.log(`资料包 ${megabytes(size)}：${path.relative(process.cwd(), target) || target}`);
if (process.env.GITHUB_OUTPUT) {
  const { appendFile } = await import("node:fs/promises");
  await appendFile(process.env.GITHUB_OUTPUT, `file=${target}\nname=${path.basename(target, ".zip")}\n`);
}
