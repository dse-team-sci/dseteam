import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, open, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { separatePageMarkdown } from "./content-library.mjs";
import { loadNews, stringifyArticleFile } from "./news-library.mjs";

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "..");
const onlineOrigin = "http://38.64.57.160";
const importLock = path.join(root, ".online-import.lock");
const sourcePath = path.join(root, "app/saved-content.json");
const uploadDirectory = path.join(root, "public/assets/uploads");
const contentDirectory = path.join(root, "content");
const maxBackupBytes = 90 * 1024 * 1024;
const uploadKey = /^[a-f0-9-]{36}\.(?:jpg|png|webp|gif|pdf|docx|md)$/;
const backupFormat = "research-team-site-backup-v1";
const privateFields = new Set(["syncBaseRevision", "editorId", "rowIds", "importWarnings"]);
const uploadReference = /(^|[\s(<\[\]'"=])(?:(?:https?:)?\/\/38\.64\.57\.160)?(\/api\/(?:media|news-file)\/[^\s<>()\[\]'"?#]+)/g;

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

// 延用动态站计算正文指纹时的字段和排序规则。
function canonicalJson(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort()
      .map(key => JSON.stringify(key) + ":" + canonicalJson(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

async function verifyOnlineVersion(manifest) {
  const { revision, syncBaseRevision, ...contentFields } = manifest.content;
  const contentHash = sha256(canonicalJson(contentFields));
  if (revision !== manifest.revision || contentHash !== manifest.contentHash) {
    throw new Error("备份正文与清单的修订或哈希不一致");
  }
  const response = await fetch(onlineOrigin + "/api/deployment-status", {
    cache: "no-store", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("无法核对线上当前版本，HTTP " + response.status);
  const current = await response.json();
  if (current.releaseId !== manifest.releaseId || current.contentHash !== contentHash) {
    throw new Error("备份与线上当前版本不一致，请重新下载当前线上备份");
  }
}

async function zipMember(file, member) {
  const { stdout } = await run("unzip", ["-p", file, member], {
    encoding: "buffer", maxBuffer: maxBackupBytes, timeout: 20000,
  });
  return stdout;
}

function validateManifest(manifest, archiveMembers) {
  if (manifest?.format !== backupFormat || manifest.origin !== "online"
    || !manifest.content || !Array.isArray(manifest.content.archives) || !Array.isArray(manifest.assets)) {
    throw new Error("请使用动态站后台导出的线上备份 ZIP");
  }

  const paths = new Map();
  const archiveNames = new Set(["backup.json"]);
  let totalBytes = 0;
  for (const asset of manifest.assets) {
    const member = "assets/" + asset.key;
    const category = /\.(?:jpg|png|webp|gif)$/.test(asset.key) ? "media" : "news-file";
    const expected = `/api/${category}/${asset.key}`;
    if (!uploadKey.test(asset.key) || asset.path !== expected || archiveNames.has(member)
      || !Number.isSafeInteger(asset.size) || asset.size < 1 || !/^[a-f0-9]{64}$/.test(asset.sha256)) {
      throw new Error("备份附件清单含无效或重复条目");
    }
    paths.set(asset.path, asset.key);
    archiveNames.add(member);
    totalBytes += asset.size;
  }
  if (manifest.stats?.assetCount !== paths.size || manifest.stats.assetBytes !== totalBytes
    || totalBytes > maxBackupBytes || archiveMembers.length !== archiveNames.size
    || new Set(archiveMembers).size !== archiveNames.size
    || archiveMembers.some(member => !archiveNames.has(member))) {
    throw new Error("备份附件清单与 ZIP 不一致");
  }
  return paths;
}

function newsPathSegment(value) {
  if (typeof value !== "string" || !value.trim() || value === "." || value === ".."
    || /[/\\\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("新闻栏目或稿件标识不能作为 Markdown 文件路径");
  }
  return encodeURIComponent(value);
}

// 新闻稿的标题、日期等写入 Markdown 文首；沿用当前仓库已固定的网址，导入不会改变任何已分享的链接。
function newsArticleFile(article, body, existing) {
  return stringifyArticleFile({
    title: article.title, date: article.date,
    slug: existing?.slug, aliases: existing?.aliases,
    status: article.status === "draft" ? "draft" : undefined,
    pinned: article.pinned === true ? true : undefined,
    cover: article.thumbnail,
    images: (article.images ?? []).map(({ image, caption }) => caption ? { image, caption } : image),
    source: article.source, externalUrl: article.externalUrl,
    attachment: article.attachment, attachmentName: article.attachmentName,
    summary: article.summary, imageSettings: article.imageSettings,
  }, body);
}

function currentNewsUrls() {
  try {
    return new Map(loadNews({ root }).records.map(({ article }) => [article.id, { slug: article.slug, aliases: article.aliases }]));
  } catch (error) {
    throw new Error("无法读取当前新闻网址，已停止导入以免改变已发布的链接：" + error.message);
  }
}

function publicSnapshot(content, uploads) {
  const existingUrls = currentNewsUrls();
  let draftsRemoved = 0;
  const referenced = new Set();
  const activeRoutes = new Set();

  const archives = content.archives.map(archive => {
    const newsArticles = archive.newsArticles.filter(article => {
      if (article.status === "draft") {
        draftsRemoved++;
        return false;
      }
      activeRoutes.add(archive.slug + ":" + encodeURIComponent(article.id));
      return true;
    });
    return { ...archive, newsArticles };
  });
  const newsRoutes = Object.fromEntries(
    Object.entries(content.newsRoutes ?? {}).filter(([key]) => activeRoutes.has(key))
  );

  // 只沿用公开页面字段和这些字段引用的附件。
  function rewrite(value) {
    if (Array.isArray(value)) return value.map(rewrite);
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value)
        .filter(([key]) => !privateFields.has(key))
        .map(([key, child]) => [key, rewrite(child)]));
    }
    if (typeof value !== "string") return value;

    return value.replace(uploadReference, (_match, separator, original) => {
      const key = uploads.get(original);
      if (!key) throw new Error("正文引用了备份中没有的附件 " + original);
      referenced.add(key);
      return separator + "/assets/uploads/" + key;
    });
  }

  const { siteName, institution, contact, contactDetails, hero, sectionTitles, sectionIntros, pageText,
    backgrounds, backgroundVisibility, appearance, appearanceMobile, members, directions,
    customSections, journalCovers, siteChrome } = content;
  const fields = { revision: "", siteName, institution, contact, contactDetails, hero, sectionTitles,
    sectionIntros, pageText, backgrounds, backgroundVisibility, appearance, appearanceMobile,
    members, directions, archives, customSections, journalCovers, newsRoutes, siteChrome };
  const snapshot = rewrite(fields);
  const newsFiles = new Map();
  const occupiedPaths = new Set();
  for (const archive of snapshot.archives) {
    const archivePath = newsPathSegment(archive.slug);
    archive.newsArticles = archive.newsArticles.map(({ body, ...article }) => {
      const articlePath = path.posix.join("news", archivePath, newsPathSegment(article.id) + ".md");
      if (typeof body !== "string" || !body.trim()) {
        throw new Error("已发布新闻缺少 Markdown 正文 " + articlePath);
      }
      const pathKey = articlePath.toLowerCase();
      if (occupiedPaths.has(pathKey)) throw new Error("重复的新闻 Markdown 路径 " + articlePath);
      occupiedPaths.add(pathKey);
      newsFiles.set(articlePath, newsArticleFile(article, body, existingUrls.get(article.id)));
      return null;
    }).filter(Boolean);
  }

  const pages = separatePageMarkdown(snapshot);
  const markdownFiles = new Map(newsFiles);
  for (const [filename, body] of pages.markdown) {
    const pathKey = filename.toLowerCase();
    if (occupiedPaths.has(pathKey)) throw new Error("重复的 Markdown 路径 " + filename);
    occupiedPaths.add(pathKey);
    markdownFiles.set(filename, body);
  }
  return { snapshot: pages.snapshot, markdownFiles, newsCount: newsFiles.size, draftsRemoved, referenced };
}

async function publishSnapshot(stage, contents, markdownFiles, stagedUploads) {
  const stagedSource = path.join(stage, "saved-content.json");
  const stagedContent = path.join(stage, "content");
  await writeFile(stagedSource, JSON.stringify(contents, null, 2) + "\n");
  await mkdir(stagedContent);
  for (const [filename, body] of markdownFiles) {
    const destination = path.resolve(stagedContent, filename);
    if (!destination.startsWith(stagedContent + path.sep)) {
      throw new Error("Markdown 路径超出内容目录 " + filename);
    }
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, body, { flag: "wx" });
  }
  await mkdir(path.dirname(sourcePath), { recursive: true });

  // 先安装正文和附件，最后用 JSON 提交；中途失败则恢复旧文件。
  const directories = [
    { target: contentDirectory, prepared: stagedContent, previous: path.join(stage, "previous-content") },
    { target: uploadDirectory, prepared: stagedUploads, previous: path.join(stage, "previous-uploads") },
  ];
  const movedOld = [];
  const movedNew = [];
  try {
    for (const directory of directories) {
      await mkdir(path.dirname(directory.target), { recursive: true });
      try {
        await rename(directory.target, directory.previous);
        movedOld.push(directory);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      await rename(directory.prepared, directory.target);
      movedNew.push(directory);
    }
    await rename(stagedSource, sourcePath);
  } catch (error) {
    const recoveryErrors = [];
    for (const directory of movedNew.reverse()) {
      try {
        await rename(directory.target, directory.prepared);
      } catch (recoveryError) {
        recoveryErrors.push(recoveryError);
      }
    }
    for (const directory of movedOld.reverse()) {
      try {
        await rename(directory.previous, directory.target);
      } catch (recoveryError) {
        recoveryErrors.push(recoveryError);
      }
    }
    if (recoveryErrors.length) {
      throw new AggregateError([error, ...recoveryErrors], "自动恢复未完成，原文件保留在 " + stage);
    }
    throw error;
  }
}

async function importBackup(file) {
  const archive = path.resolve(file);
  const { stdout } = await run("unzip", ["-Z", "-1", archive], { timeout: 20000 });
  const archiveMembers = stdout.trim().split(/\r?\n/);
  const manifest = JSON.parse(await zipMember(archive, "backup.json"));
  const uploads = validateManifest(manifest, archiveMembers);
  await verifyOnlineVersion(manifest);
  const { snapshot, markdownFiles, newsCount, draftsRemoved, referenced } = publicSnapshot(manifest.content, uploads);

  const lock = await open(importLock, "wx");
  let stage;
  let preserveStage = false;
  try {
    stage = await mkdtemp(path.join(root, ".online-import-"));
    const stagedUploads = path.join(stage, "uploads");
    await mkdir(stagedUploads);

    for (const asset of manifest.assets) {
      const bytes = await zipMember(archive, "assets/" + asset.key);
      if (bytes.length !== asset.size || sha256(bytes) !== asset.sha256) {
        throw new Error("备份附件校验失败 " + asset.path);
      }
      if (referenced.has(asset.key)) await writeFile(path.join(stagedUploads, asset.key), bytes);
    }

    await verifyOnlineVersion(manifest);
    await publishSnapshot(stage, snapshot, markdownFiles, stagedUploads);
    console.log(`线上发布 ${manifest.releaseId}，内容修订 ${manifest.revision}`);
    console.log(`正文哈希 ${manifest.contentHash}，导入 ${newsCount} 篇新闻和 ${markdownFiles.size - newsCount} 份其他 Markdown 内容，保留 ${referenced.size} 个公开附件和 ${Object.keys(snapshot.newsRoutes).length} 个历史新闻编号，移除 ${draftsRemoved} 条草稿。`);
  } catch (error) {
    preserveStage = error instanceof AggregateError;
    throw error;
  } finally {
    try {
      if (stage && !preserveStage) await rm(stage, { recursive: true, force: true });
    } finally {
      await lock.close();
      await rm(importLock, { force: true });
    }
  }
}

if (process.argv.length !== 3 || process.argv[2] === "--help") {
  console.log("用法  node scripts/import-online-backup.mjs <线上备份.zip>");
  if (process.argv[2] !== "--help") process.exitCode = 1;
} else {
  try {
    await importBackup(process.argv[2]);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
