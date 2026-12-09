// 新闻网址与素材的命令行工具。
//   node scripts/news-urls.mjs media    把稿件文件夹里的图片、附件复制到 public/assets/news/（构建前自动运行）
//   node scripts/news-urls.mjs assign   为已发布但还没有 slug 或日期的稿件写入文首（发布工作流在合并后运行）
//   node scripts/news-urls.mjs check [--base <git 引用>] [--summary <文件>] [--comment <文件>] [--site-url <网址>]
//                                       检查稿件并列出每篇新闻发布后的网址（PR 检查运行）
import { execFileSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { addFrontMatterFields, loadNews, newsDirectory, newsMediaPrefix } from "./news-library.mjs";

const root = path.resolve(import.meta.dirname, "..");
const [command, ...rest] = process.argv.slice(2);
const options = {};
for (let index = 0; index < rest.length; index += 2) options[rest[index].replace(/^--/, "")] = rest[index + 1];

function fail(problems) {
  console.error("新闻稿需要修改：");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

function copyMedia() {
  const source = path.join(root, newsDirectory);
  const target = path.join(root, "public", ...newsMediaPrefix.split("/").filter(Boolean));
  rmSync(target, { recursive: true, force: true });
  let count = 0;
  const walk = directory => {
    for (const name of readdirSync(directory)) {
      if (name.startsWith(".")) continue;
      const full = path.join(directory, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (!/\.md$/i.test(name)) {
        const destination = path.join(target, path.relative(source, full).normalize("NFC"));
        cpSync(full, destination);
        count++;
      }
    }
  };
  if (existsSync(source)) walk(source);
  console.log(`新闻素材：已复制 ${count} 个文件到 public${newsMediaPrefix}/`);
}

function assign() {
  const { records, problems, warnings } = loadNews({ root });
  for (const warning of warnings) console.warn(`提示：${warning}`);
  if (problems.length) fail(problems);
  let changed = 0;
  for (const { article, meta } of records) {
    if (article.status === "draft") continue;
    const fields = {};
    if (meta.generatedSlug) fields.slug = meta.generatedSlug;
    if (meta.generatedDate) fields.date = meta.generatedDate;
    if (!Object.keys(fields).length) continue;
    writeFileSync(meta.file, addFrontMatterFields(readFileSync(meta.file, "utf8"), fields));
    console.log(`已固定网址 /news/${article.slug}/ ← ${path.relative(root, meta.file)}（${article.title}）`);
    changed++;
  }
  if (!changed) console.log("没有需要固定网址的新闻稿。");
}

function loadBase(reference) {
  const directory = mkdtempSync(path.join(tmpdir(), "news-base-"));
  try {
    const archive = execFileSync("git", ["archive", reference, "app/saved-content.json", newsDirectory], { cwd: root, maxBuffer: 512 * 1024 * 1024 });
    execFileSync("tar", ["-x", "-C", directory], { input: archive });
    return loadNews({ root: directory });
  } catch (error) {
    console.warn(`提示：无法读取 ${reference} 的新闻稿，跳过网址变化检查（${error.message.split("\n")[0]}）`);
    return null;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function cell(value) {
  return String(value).replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function check() {
  const current = loadNews({ root });
  const problems = [...current.problems];
  const base = options.base ? loadBase(options.base) : null;
  const siteUrl = (options["site-url"] ?? "").replace(/\/+$/, "");

  // 网站不保留旧网址跳转：改 slug 或删除稿件后，原网址合并后都会打不开。两种情况都列出来提醒，不拦截。
  const deleted = [];
  const notices = [];
  if (base) {
    const available = new Set(current.records.map(({ article }) => article.slug));
    const currentById = new Map(current.records.map(record => [record.article.id, record]));
    for (const record of base.records) {
      const { article, meta } = record;
      if (article.status === "draft" || !meta.storedSlug || available.has(meta.storedSlug)) continue;
      const now = currentById.get(article.id);
      if (now) {
        notices.push(`「${article.title}」的网址将从 /news/${meta.storedSlug}/ 改为 /news/${now.article.slug}/，合并后旧网址打不开。如非有意修改，请把 slug 改回原值`);
      } else {
        deleted.push(record);
      }
    }
  }

  const before = new Map((base?.records ?? []).map(record => [record.article.id, record]));
  const rows = [];
  let pending = false;
  for (const { category, article, meta } of current.records) {
    const previous = before.get(article.id);
    const changed = !previous || previous.category !== category || previous.article.title !== article.title
      || previous.article.date !== article.date || previous.article.status !== article.status
      || previous.meta.storedSlug !== meta.storedSlug || previous.article.body !== article.body;
    if (base && !changed) continue;
    const url = `${siteUrl}/news/${article.slug}/`;
    // 网站上已经能打开的网址保留为链接；尚未发布的网址写成代码样式，避免合并前点开看到 404，
    // 也避免 GitHub 把紧跟其后的中文说明连进链接。
    const live = previous && previous.article.status !== "draft" && previous.meta.storedSlug === article.slug;
    const shown = live ? url : `\`${url}\``;
    if (article.status !== "draft" && !live) pending = true;
    rows.push([
      article.status === "draft" ? "草稿（不公开）" : previous ? "修改" : "新增",
      article.title,
      meta.generatedDate ? `${article.date}（未填写，按合并当天）` : article.date || "—",
      article.status === "draft" ? "发布时生成" : meta.generatedSlug ? `${shown} （合并后固定）` : shown,
      path.relative(root, meta.file),
    ]);
  }

  for (const { article, meta } of deleted) {
    rows.push(["删除", article.title, article.date || "—", `\`${siteUrl}/news/${meta.storedSlug}/\` （合并后无法打开）`, path.relative(meta.root, meta.file)]);
  }

  const lines = ["### 新闻网址预览", ""];
  if (rows.length) {
    lines.push("| 状态 | 标题 | 日期 | 发布后的网址 | 文件 |", "| --- | --- | --- | --- | --- |");
    for (const row of rows) lines.push(`| ${row.map(cell).join(" | ")} |`);
    if (pending) lines.push("", "灰色网址要等这个 PR 合并、网站发布完成（约 3 分钟）后才能打开，合并前打开会显示 404。");
    if (deleted.length) lines.push("", "标为「删除」的新闻合并后会从网站消失，原网址显示 404。只想暂时隐藏时，改为在文首写「状态：草稿」，以后恢复时网址不变。");
  } else {
    lines.push("本次修改不涉及新闻稿。");
  }
  if (problems.length) lines.push("", "#### 需要修改", "", ...problems.map(problem => `- ${problem}`));
  const hints = [...notices, ...current.warnings];
  if (hints.length) lines.push("", "#### 提示", "", ...hints.map(hint => `- ${hint}`));
  const report = lines.join("\n") + "\n";
  console.log(report);
  if (options.summary) appendFileSync(options.summary, report);
  // 只有涉及新闻稿或发现问题时才在 PR 下留言。
  if (options.comment && (rows.length || problems.length)) writeFileSync(options.comment, `<!-- news-url-preview -->\n${report}`);
  if (problems.length) process.exit(1);
}

if (command === "media") copyMedia();
else if (command === "assign") assign();
else if (command === "check") check();
else {
  console.log("用法：node scripts/news-urls.mjs media | assign | check [--base 引用] [--summary 文件] [--comment 文件] [--site-url 网址]");
  process.exitCode = 1;
}
