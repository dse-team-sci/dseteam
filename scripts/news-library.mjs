// 新闻稿的读取、网址生成与校验。网站构建、发布工作流和导入脚本共用本文件。
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export const newsDirectory = "content/news";
export const newsMediaPrefix = "/assets/news";
export const legacyCategoryCodes = { events: "1011", updates: "1012" };
const nonNewsArchiveSlugs = new Set(["publications", "projects", "awards", "patents", "more"]);
const imageExtension = /\.(?:jpe?g|png|webp|gif|avif|svg)$/i;
const attachmentExtension = /\.(?:pdf|docx?|xlsx?|pptx?|zip)$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// 编辑者可以用中文字段名，冒号用全角或半角均可。
const fieldNames = new Map(Object.entries({
  id: "id",
  title: "title", 标题: "title",
  date: "date", 日期: "date", 发布日期: "date",
  slug: "slug", 网址: "slug",
  aliases: "aliases", 旧网址: "aliases",
  status: "status", 状态: "status",
  cover: "thumbnail", thumbnail: "thumbnail", 封面: "thumbnail",
  images: "images", 图片: "images",
  attachment: "attachment", 附件: "attachment",
  attachmentname: "attachmentName", 附件名称: "attachmentName",
  source: "source", 来源: "source",
  externalurl: "externalUrl", link: "externalUrl", 原文链接: "externalUrl", 相关链接: "externalUrl",
  summary: "summary", 摘要: "summary",
  pinned: "pinned", 置顶: "pinned",
  imagesettings: "imageSettings",
}));

export class NewsContentError extends Error {}

/* ---------- 文首信息 ---------- */

function parseValue(raw) {
  const value = raw.trim();
  if (!value) return "";
  if (/^["[{]/.test(value)) {
    try { return JSON.parse(value); } catch { /* 标题等文字可以直接以引号或括号开头 */ }
  }
  const quoted = /^'(.*)'$/.exec(value);
  return quoted ? quoted[1].replace(/''/g, "'") : value;
}

const fieldLine = /^([^\s:：#\-][^:：]{0,30}?)\s*[:：](.*)$/;

function parseFields(source) {
  const data = {};
  const lines = source.split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const field = /^\S/.test(line) && fieldLine.exec(line);
    if (!field) throw new NewsContentError(`文首信息第 ${index + 2} 行无法识别：${line.trim()}`);
    const key = field[1].trim();
    if (field[2].trim()) { data[key] = parseValue(field[2]); continue; }
    // 空值后面跟随缩进或以 - 开头的行，组成列表或对象。
    const block = [];
    while (index + 1 < lines.length && (/^\s+\S/.test(lines[index + 1]) || /^-\s/.test(lines[index + 1]) || !lines[index + 1].trim())) {
      if (lines[index + 1].trim()) block.push(lines[index + 1]);
      index++;
    }
    data[key] = parseBlock(block);
  }
  return data;
}

function parseBlock(lines) {
  if (!lines.length) return "";
  if (!lines.some(line => /^\s*-(?:\s|$)/.test(line))) return parseFields(lines.map(line => line.trim()).join("\n"));
  const items = [];
  for (const line of lines) {
    const item = /^\s*-(?:\s+(.*))?$/.exec(line);
    const text = item ? item[1] ?? "" : line.trim();
    const pair = fieldLine.exec(text.trim());
    if (item) {
      items.push(pair && !/^https?$/i.test(pair[1]) ? { [pair[1].trim()]: parseValue(pair[2]) } : parseValue(text));
    } else if (pair && items.length && typeof items.at(-1) === "object" && !Array.isArray(items.at(-1))) {
      items.at(-1)[pair[1].trim()] = parseValue(pair[2]);
    } else {
      throw new NewsContentError(`文首信息列表无法识别：${line.trim()}`);
    }
  }
  return items;
}

export function parseFrontMatter(source) {
  const text = source.replace(/^﻿/, "");
  const match = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!match) return { data: {}, body: text, hasFrontMatter: false };
  return { data: parseFields(match[1] ?? ""), body: text.slice(match[0].length), hasFrontMatter: true };
}

function formatScalar(value) {
  if (typeof value !== "string") return JSON.stringify(value);
  if (!value || value !== value.trim() || /[\r\n]/.test(value) || /^["'[{#\-]/.test(value) || /^(?:true|false|null)$/i.test(value)) {
    return JSON.stringify(value);
  }
  return value;
}

export function formatFrontMatterField(key, value) {
  if (Array.isArray(value) && value.length && value.every(item => typeof item === "string"
    || (item && typeof item === "object" && Object.values(item).every(child => typeof child === "string")))) {
    return [`${key}:`, ...value.map(item => typeof item === "string"
      ? `  - ${formatScalar(item)}`
      : Object.entries(item).map(([name, child], index) => `${index ? "    " : "  - "}${name}: ${formatScalar(child)}`).join("\n"))].join("\n");
  }
  return `${key}: ${formatScalar(value)}`;
}

export function stringifyArticleFile(fields, body) {
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== "" && !(Array.isArray(value) && !value.length))
    .map(([key, value]) => formatFrontMatterField(key, value));
  return `---\n${lines.join("\n")}\n---\n\n${body.replace(/^\s*\n/, "")}`;
}

/** 只补写缺少的字段，保留编辑者原有的写法和顺序。 */
export function addFrontMatterFields(source, fields) {
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = Object.entries(fields).map(([key, value]) => formatFrontMatterField(key, value).replace(/\n/g, newline));
  if (!lines.length) return source;
  const text = source.replace(/^﻿/, "");
  const match = /^---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?(?=---[ \t]*(?:\r?\n|$))/.exec(text);
  if (match) return match[0] + lines.join(newline) + newline + text.slice(match[0].length);
  return `---${newline}${lines.join(newline)}${newline}---${newline}${newline}${text}`;
}

/* ---------- 网址 ---------- */

const digits = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function chineseNumber(text) {
  let total = 0;
  let current = 0;
  for (const character of text) {
    if (character === "百") { total += (current || 1) * 100; current = 0; }
    else if (character === "十") { total += (current || 1) * 10; current = 0; }
    else current = digits[character];
  }
  return total + current;
}

// 按具体主题到常见类型的顺序匹配，保持网址短且可预测。
const seminarPattern = /学术研讨|研讨会|组会|研究进展汇报|\bseminar\b/i;
const topicRules = [
  [/国家奖学金|\bnational scholarship\b/i, "national-scholarship"],
  [/随机振动|\brandom vibration\b/i, "random-vibration"],
  [/混沌.*预测|\bchaos prediction\b/i, "chaos-prediction"],
  [/随机.*建模|\bstochastic modeling\b/i, "stochastic-modeling"],
  [/混纺纱.*质量|\byarn quality\b/i, "yarn-quality"],
  [/市场调查.*培训|正大杯.*培训|\bsurvey contest training\b/i, "survey-contest-training"],
  [/人工智能创新.*奖|\bai innovation award\b/i, "ai-innovation-award"],
  [/数学建模.*奖|\b(?:math )?modeling award\b/i, "modeling-award"],
  [/创新基金|科研基金|获批.*项目|\bresearch grant\b/i, "research-grant"],
  [/学术交流|学术访问|\bacademic (?:exchange|visit)\b/i, "academic-exchange"],
  [/获奖|获.*奖|\b(?:award|prize)\b/i, "award"],
  [/竞赛|比赛|大赛|\b(?:contest|competition)\b/i, "contest"],
  [/会议|论坛|年会|\b(?:conference|forum|symposium)\b/i, "conference"],
  [/论文|期刊|\b(?:paper|journal)\b/i, "paper"],
];

export function slugFromTitle(title, category = "events") {
  const normalized = String(title ?? "").normalize("NFKC")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>|\$[^$]*\$/g, " ");
  if (seminarPattern.test(normalized)) {
    const ordinal = /第\s*([0-9]{1,4}|[零〇一二两三四五六七八九十百]+)\s*次/.exec(normalized)
      ?? /\bseminar\s+#?\s*([0-9]{1,4})\b/i.exec(normalized);
    if (!ordinal) return "seminar";
    const value = ordinal[1];
    const number = /^\d+$/.test(value) ? Number(value) : chineseNumber(value);
    return number > 0 ? `seminar-${number}` : "seminar";
  }

  const topic = topicRules.find(([pattern]) => pattern.test(normalized))?.[1];
  return topic ?? (category === "updates" ? "research-update" : "team-event");
}

export function isValidSlug(value) {
  return typeof value === "string" && value.length <= 80 && slugPattern.test(value);
}

export function newsArticleUrl(slug) {
  return `/news/${slug}`;
}

/* ---------- 日期 ---------- */

export function normalizeDate(value) {
  const text = String(value ?? "").trim().normalize("NFKC");
  if (!text) return "";
  const match = /^(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/.exec(text);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function todayInChina(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/* ---------- 读取稿件 ---------- */

export function isNewsArchive(archive) {
  return Object.hasOwn(legacyCategoryCodes, archive.slug) || archive.homeAnchor === "news" && !nonNewsArchiveSlugs.has(archive.slug);
}

function text(value) {
  return typeof value === "string" ? value.trim() : value === undefined || value === null ? "" : String(value).trim();
}

function isTrue(value) {
  return value === true || /^(?:true|yes|是|置顶)$/i.test(text(value));
}

function isDraft(data) {
  return /^(?:draft|草稿|未发布|不发布)$/i.test(text(data.status)) || isTrue(data.draft);
}

function mediaUrl(relativeFile) {
  return `${newsMediaPrefix}/${relativeFile.split("/").map(encodeURIComponent).join("/")}`;
}

function isRelativeReference(value) {
  return Boolean(value) && !/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(value);
}

function sortedNames(directory) {
  return readdirSync(directory).map(name => name.normalize("NFC")).sort((left, right) => left < right ? -1 : left > right ? 1 : 0);
}

function listArticleSources(root, categories) {
  const base = path.join(root, newsDirectory);
  const sources = [];
  const problems = [];
  if (!existsSync(base)) return { sources, problems };
  for (const category of sortedNames(base)) {
    const categoryDirectory = path.join(base, category);
    if (!statSync(categoryDirectory).isDirectory() || category.startsWith(".") || category.startsWith("_")) continue;
    if (!categories.has(category)) {
      problems.push(`content/news/${category} 不是网站已有的新闻栏目，可用栏目：${[...categories].join("、")}`);
      continue;
    }
    for (const name of sortedNames(categoryDirectory)) {
      if (name.startsWith(".") || name.startsWith("_") || /^readme\.md$/i.test(name)) continue;
      const full = path.join(categoryDirectory, name);
      if (statSync(full).isDirectory()) {
        const markdown = sortedNames(full).filter(file => /\.md$/i.test(file) && !/^readme\.md$/i.test(file) && !file.startsWith("_"));
        if (markdown.length !== 1) {
          problems.push(`content/news/${category}/${name}/ 需要恰好一个 .md 正文文件，当前有 ${markdown.length} 个`);
          continue;
        }
        sources.push({ category, id: name, file: path.join(full, markdown[0]), folder: full, relativeFolder: `${category}/${name}` });
      } else if (/\.md$/i.test(name)) {
        sources.push({ category, id: name.replace(/\.md$/i, ""), file: full, folder: null, relativeFolder: category });
      }
    }
  }
  return { sources, problems };
}

function firstHeading(body) {
  const match = /^\s*#[ \t]+(.+?)[ \t#]*(?:\r?\n|$)/.exec(body);
  return match ? { title: match[1].trim(), body: body.slice(match[0].length) } : null;
}

const fileReference = /\.(?:jpe?g|png|webp|gif|avif|svg|pdf|docx?|xlsx?|pptx?|zip)$/i;

function resolveFile(source, reference, problems, label, required = true) {
  const value = text(reference);
  if (!isRelativeReference(value)) return value;
  let decoded = value;
  try { decoded = decodeURIComponent(value); } catch { /* 保留原样 */ }
  const newsRoot = path.join(source.root, newsDirectory);
  const full = path.resolve(source.folder ?? path.dirname(source.file), decoded.normalize("NFC"));
  if (!full.startsWith(newsRoot + path.sep) || !existsSync(full) || !statSync(full).isFile()) {
    if (required || fileReference.test(decoded)) problems.push(`${label}引用的文件不存在：${value}`);
    return value;
  }
  return mediaUrl(path.relative(newsRoot, full).split(path.sep).join("/"));
}

function rewriteBodyReferences(source, body, problems, label) {
  const resolve = reference => resolveFile(source, reference, problems, label, false);
  return body
    .replace(/(!?\[[^\]\n]*\]\()\s*<([^>\n]+)>(\s*(?:"[^"\n]*")?\s*\))/g, (match, start, target, end) =>
      isRelativeReference(target) ? `${start}${resolve(target)}${end}` : match)
    .replace(/(!?\[[^\]\n]*\]\()\s*([^)\s<>]+)(\s*(?:"[^"\n]*")?\s*\))/g, (match, start, target, end) =>
      isRelativeReference(target) ? `${start}${resolve(target)}${end}` : match)
    .replace(/(<(?:img|a|source)\b[^>]*?\s(?:src|href)=)(["'])([^"'\n]+)\2/gi, (match, start, quote, target) =>
      isRelativeReference(target) ? `${start}${quote}${resolve(target)}${quote}` : match);
}

function normalizeImages(value, source, problems, label) {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return list.flatMap(item => {
    const entry = typeof item === "string" ? { image: item } : item && typeof item === "object" ? item : null;
    if (!entry || !text(entry.image ?? entry.图片)) return [];
    const { image, 图片: chineseImage, caption, 说明: chineseCaption, ...rest } = entry;
    return [{ ...rest, image: resolveFile(source, image ?? chineseImage, problems, label), caption: text(caption ?? chineseCaption) }];
  });
}

function canonicalFields(data) {
  const fields = {};
  for (const [key, value] of Object.entries(data)) {
    const name = fieldNames.get(key.toLowerCase()) ?? fieldNames.get(key) ?? key;
    fields[name] = value;
  }
  return fields;
}

function readArticle(source, legacy) {
  const label = `${path.relative(source.root, source.file).split(path.sep).join("/")}：`;
  const problems = [];
  const raw = readFileSync(source.file, "utf8");
  let parsed;
  try {
    parsed = parseFrontMatter(raw);
  } catch (error) {
    return { problems: [label + error.message] };
  }
  const data = { ...canonicalFields(legacy ?? {}), ...canonicalFields(parsed.data) };
  let body = parsed.body;
  let title = text(data.title);
  if (!title) {
    const heading = firstHeading(body);
    if (heading) ({ title, body } = heading);
  }
  if (!title) problems.push(`${label}缺少标题：在文首写 title: 标题，或让正文第一行为 # 标题`);
  if (!body.trim() && !text(data.attachment) && !text(data.externalUrl) && !source.folder) problems.push(`${label}正文为空`);

  const nameDate = /^(\d{4}-\d{2}-\d{2})(?:\D|$)/.exec(source.id)?.[1];
  let date = normalizeDate(data.date);
  if (date === null) { problems.push(`${label}日期格式不正确：${text(data.date)}，请写成 2026-12-07`); date = ""; }
  const dateSource = date ? "front-matter" : nameDate && normalizeDate(nameDate) ? "name" : "missing";
  if (!date && dateSource === "name") date = nameDate;

  // 稿件标识默认取文件夹名或文件名；旧稿改成文件夹后在文首保留 id，旧站编号和 /archive 旧地址仍对应同一篇。
  const id = text(data.id) || source.id;
  if (text(data.id) && !isValidSlug(id)) problems.push(`${label}稿件标识 id 只能用小写字母、数字和连字符：${id}`);

  const slug = text(data.slug);
  if (slug && !isValidSlug(slug)) problems.push(`${label}网址 slug 只能用小写字母、数字和连字符：${slug}`);
  const aliases = (Array.isArray(data.aliases) ? data.aliases : data.aliases ? [data.aliases] : []).map(text).filter(Boolean);
  for (const alias of aliases) if (!isValidSlug(alias)) problems.push(`${label}旧网址 aliases 格式不正确：${alias}`);

  body = rewriteBodyReferences(source, body, problems, label);
  const images = normalizeImages(data.images, source, problems, label);
  let thumbnail = data.thumbnail === undefined ? undefined : resolveFile(source, data.thumbnail, problems, label);
  let attachment = resolveFile(source, data.attachment, problems, label);

  // 稿件文件夹中的图片和附件无需逐一登记：未在正文出现的图片依次附在文末，唯一的 PDF 或 Word 作为原文附件。
  if (source.folder) {
    const used = new Set([body, thumbnail, attachment, ...images.map(item => item.image)].join("\n").match(/\/assets\/news\/[^\s)"'<>]+/g) ?? []);
    const files = sortedNames(source.folder).filter(name => !name.startsWith(".") && !name.startsWith("_"));
    for (const name of files) {
      const url = mediaUrl(`${source.relativeFolder}/${name}`);
      if (imageExtension.test(name) && !used.has(url)) images.push({ image: url, caption: "" });
    }
    const documents = files.filter(name => attachmentExtension.test(name));
    if (!attachment && documents.length === 1) attachment = mediaUrl(`${source.relativeFolder}/${documents[0]}`);
  }
  if (thumbnail === undefined) {
    thumbnail = images[0]?.image ?? /!\[[^\]]*\]\(\s*<?([^)\s>]+)/.exec(body)?.[1] ?? "";
  }

  const article = {
    id,
    title,
    date,
    summary: text(data.summary),
    body,
    thumbnail: text(thumbnail),
    ...(data.pinned !== undefined ? { pinned: isTrue(data.pinned) } : {}),
    images,
    attachment: text(attachment),
    attachmentName: text(data.attachmentName) || (attachment && source.folder ? decodeURIComponent(attachment.split("/").at(-1)) : ""),
    source: text(data.source),
    status: isDraft(data) ? "draft" : "published",
    externalUrl: text(data.externalUrl),
    ...(data.imageSettings && typeof data.imageSettings === "object" ? { imageSettings: data.imageSettings } : {}),
    slug,
    aliases,
  };
  return { article, problems, meta: { ...source, dateSource, storedSlug: slug, hasTitleField: Boolean(text(data.title)) } };
}

export function readLegacyRoutes(newsRoutes) {
  const byId = new Map();
  for (const [key, number] of Object.entries(newsRoutes ?? {})) {
    const separator = key.indexOf(":");
    const category = key.slice(0, separator);
    let id;
    try { id = decodeURIComponent(key.slice(separator + 1)); } catch { continue; }
    const code = legacyCategoryCodes[category];
    if (!code || !/^[1-9]\d*$/.test(String(number))) continue;
    const paths = byId.get(id) ?? [];
    paths.push({ category, path: `/info/${code}/${number}.htm`, number: String(number) });
    byId.set(id, paths);
  }
  return byId;
}

/**
 * 读取全部新闻稿。已发布但尚未写入 slug 的稿件按标题生成网址并避开已占用的网址；
 * 发布工作流随后把生成结果写回稿件，之后标题、日期或栏目怎样修改都不再影响网址。
 */
export function loadNews({ root = process.cwd(), content, today = todayInChina() } = {}) {
  const site = content ?? JSON.parse(readFileSync(path.join(root, "app/saved-content.json"), "utf8"));
  const archives = (site.archives ?? []).filter(isNewsArchive);
  const categories = new Set(archives.map(archive => archive.slug));
  const { sources, problems } = listArticleSources(root, categories);
  const warnings = [];
  const legacyJson = new Map();
  for (const archive of archives) for (const article of archive.newsArticles ?? []) legacyJson.set(`${archive.slug}\u0000${article.id}`, article);

  const records = [];
  const seenIds = new Map();
  for (const source of sources) {
    const result = readArticle({ ...source, root }, legacyJson.get(`${source.category}\u0000${source.id}`));
    problems.push(...result.problems);
    if (!result.article) continue;
    const id = result.article.id;
    legacyJson.delete(`${source.category}\u0000${source.id}`);
    legacyJson.delete(`${source.category}\u0000${id}`);
    if (seenIds.has(id)) {
      problems.push(`稿件标识 ${id} 同时出现在 ${seenIds.get(id)} 和 ${path.relative(root, source.file)}，请为其中一篇改名`);
      continue;
    }
    seenIds.set(id, path.relative(root, source.file));
    records.push({ category: source.category, article: result.article, meta: result.meta });
  }
  for (const key of legacyJson.keys()) problems.push(`saved-content.json 登记的新闻 ${key.replace("\u0000", ":")} 找不到 Markdown 正文`);

  const owners = new Map();
  const claim = (slug, record, kind) => {
    const owner = owners.get(slug);
    if (owner && owner !== record) problems.push(`网址 /news/${slug} 同时属于「${owner.article.title}」和「${record.article.title}」（${kind}），请修改其中一篇的 slug`);
    else owners.set(slug, record);
  };
  for (const record of records) {
    if (record.article.slug) claim(record.article.slug, record, "slug");
    for (const alias of record.article.aliases) claim(alias, record, "aliases");
  }

  const pending = records.filter(record => !record.article.slug && record.article.status === "published")
    .sort((left, right) => (left.article.date || "9999").localeCompare(right.article.date || "9999")
      || left.category.localeCompare(right.category) || left.article.id.localeCompare(right.article.id));
  for (const record of pending) {
    const date = record.article.date || today;
    const topic = slugFromTitle(record.article.title, record.category);
    const base = `${date}-${topic}`;
    let slug = base;
    for (let suffix = 2; owners.has(slug); suffix++) slug = `${base}-${suffix}`;
    owners.set(slug, record);
    record.article.slug = slug;
    record.meta.generatedSlug = slug;
  }
  for (const record of records) {
    if (!record.article.date && record.article.status === "published") {
      record.article.date = today;
      record.meta.generatedDate = today;
    }
  }

  const legacy = readLegacyRoutes(site.newsRoutes);
  const byId = new Map(records.map(record => [record.article.id, record]));
  for (const id of legacy.keys()) {
    if (!byId.has(id)) warnings.push(`历史新闻编号对应的稿件 ${id} 已不存在，原 .htm 地址将无法打开`);
  }
  for (const record of records) record.legacyPaths = legacy.get(record.article.id) ?? [];

  return { site, records, problems, warnings, categories: [...categories] };
}
