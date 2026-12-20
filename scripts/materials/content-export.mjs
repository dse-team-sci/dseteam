// 移植自线上后台的分类资料导出（research-team-site/app/content-export.ts），
// 栏目结构、命名、TXT 与 Excel 格式保持一致；资源改为从本仓库 public/ 读取。
import { Lexer } from "marked";
import { getSiteChrome } from "../../app/site-chrome.ts";
import catalogue from "../../app/data/journal-covers.json" with { type: "json" };
import { exportSpreadsheet } from "./spreadsheet.mjs";

const encoder = new TextEncoder();
const imageExtension = /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i;
// 与 scripts/news-library.mjs 认可的新闻附件类型一致，另含 Markdown 与纯文本。
const attachmentExtension = /\.(?:pdf|docx?|xlsx?|pptx?|zip|md|txt)$/i;
// 站内地址按此虚拟域名解析：同域即站内文件，其余均为站外链接。
const SITE_ORIGIN = "https://site.invalid";

const isPublishedArticle = article => article.status !== "draft";
const getJournalCatalogue = content => content?.journalCovers ?? catalogue;

export function safeExportName(value, fallback = "未命名内容", length = 40) {
  let name = Array.from(value.normalize("NFC").replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_")
    .replace(/\s+/g, " ").trim()).slice(0, length).join("").replace(/[. ]+$/g, "");
  if (!name || name === "." || name === "..") name = fallback;
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = "_" + name;
  return name;
}

function uniqueName(base, used) {
  let name = base;
  for (let index = 2; used.has(name.normalize("NFKC").toLowerCase()); index++) name = `${base}_${String(index).padStart(2, "0")}`;
  used.add(name.normalize("NFKC").toLowerCase());
  return name;
}

function decodeEntities(value) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, code) => {
    if (!code.startsWith("#")) return entities[code.toLowerCase()] ?? whole;
    const point = Number.parseInt(code.slice(code[1].toLowerCase() === "x" ? 2 : 1), code[1].toLowerCase() === "x" ? 16 : 10);
    return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : whole;
  });
}

function children(token) {
  if (token.type === "list") return token.items.flatMap(item => item.tokens);
  if (token.type === "table") return [token.header, ...token.rows].flatMap(row => row.flatMap(cell => cell.tokens));
  return "tokens" in token && Array.isArray(token.tokens) ? token.tokens : [];
}

function htmlAttribute(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return decodeEntities(match?.[1] ?? match?.[2] ?? match?.[3] ?? "");
}

// 返回 [地址, 用途, 说明]。
function markdownAssets(source) {
  const assets = [];
  function visit(tokens) {
    for (const token of tokens) {
      if (token.type === "image") {
        assets.push([token.href, "正文图", token.text]);
      } else if (token.type === "link") {
        if (attachmentExtension.test(token.href.split(/[?#]/)[0])) assets.push([token.href, "附件", token.text]);
      } else if (token.type === "html") {
        for (const match of token.text.matchAll(/<(img|a)\b[^>]*>/gi)) {
          const image = match[1].toLowerCase() === "img";
          const href = htmlAttribute(match[0], image ? "src" : "href");
          if (href && (image || attachmentExtension.test(href.split(/[?#]/)[0]))) assets.push([href, image ? "正文图" : "附件", htmlAttribute(match[0], "alt")]);
        }
      }
      visit(children(token));
    }
  }
  visit(Lexer.lex(source || "", { gfm: true }));
  return assets;
}

/** 保留段落、表格、公式原文、代码及链接，图片改为本地文件说明。 */
export function exportPlainText(source, resolveImage = value => value) {
  const htmlLinks = [];
  function render(tokens) {
    return tokens.map(token => {
      switch (token.type) {
        case "heading": case "paragraph": case "blockquote": return render(children(token)).trim() + "\n\n";
        case "list": return token.items.map((item, i) => `${token.ordered ? `${i + 1}.` : "•"} ${render(item.tokens).trim()}`).join("\n") + "\n\n";
        case "table": return [token.header, ...token.rows].map(row => row.map(cell => render(cell.tokens).trim()).join("\t")).join("\n") + "\n\n";
        case "image": return `图片：${token.text || "正文图"}（${resolveImage(token.href)}）`;
        case "link": return `${render(token.tokens)}（${resolveImage(token.href)}）`;
        case "strong": case "em": case "del": return render(children(token));
        case "text": return children(token).length ? render(children(token)) : token.text;
        case "code": return token.text + "\n\n";
        case "codespan": case "escape": return token.text;
        case "html": return token.text.replace(/<img\b[^>]*>/gi, tag => `图片：${htmlAttribute(tag, "alt") || "正文图"}（${resolveImage(htmlAttribute(tag, "src"))}）`)
          .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
          .replace(/<\/?a\b[^>]*>/gi, tag => {
            if (!tag.startsWith("</")) { htmlLinks.push(htmlAttribute(tag, "href")); return ""; }
            const href = htmlLinks.pop();
            return href ? `（${resolveImage(href)}）` : "";
          }).replace(/<\/?(?:p|div|br|li|tr|h[1-6])\b[^>]*>/gi, "\n").replace(/<[^>]*>/g, "");
        case "hr": case "space": return "\n\n";
        case "br": return "\n";
        default: return token.raw;
      }
    }).join("");
  }
  return decodeEntities(render(Lexer.lex((source || "").replace(/\r\n?/g, "\n"), { gfm: true }))).replace(/\n{3,}/g, "\n\n").trim();
}

export function publishedExportContent(content) {
  return { ...content, archives: content.archives.map(archive => ({ ...archive, newsArticles: archive.newsArticles.filter(isPublishedArticle) })) };
}

/** 站内资源返回网址路径（已解码，不含开头的 /），站外资源返回 null。 */
export function localExportPath(source) {
  if (!source.trim()) return null;
  const url = new URL(source.trim(), SITE_ORIGIN);
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || /[\\\u0000-\u001f]/.test(source)) throw new Error("资料中包含无效的资源地址：" + source);
  if (url.origin !== SITE_ORIGIN) return null;
  let segments;
  try { segments = url.pathname.split("/").slice(1).map(decodeURIComponent); }
  catch { throw new Error("资料中包含无效的资源地址：" + source); }
  if (!segments.length || segments.some(segment => !segment || segment === "." || segment === ".." || /[\\/\u0000-\u001f]/.test(segment))) {
    throw new Error("资料中包含无效的站内资源路径：" + source);
  }
  return segments.join("/");
}

export function buildContentExport(input, revision) {
  const content = publishedExportContent(input);
  const plan = { categories: [], documents: [], files: [], revision };
  const categoryNames = new Map();
  const documentNames = new Map();

  function category(title, parent) {
    const prefix = parent?.path ?? "";
    const used = categoryNames.get(prefix) ?? new Set();
    categoryNames.set(prefix, used);
    const name = uniqueName(safeExportName(title, "未命名栏目", 30), used);
    const result = { title, path: prefix ? prefix + "/" + name : name, tables: [] };
    plan.categories.push(result);
    return result;
  }

  // fields: [标签, 内容][]；images: [地址, 用途, 说明?][]
  function document(target, type, title, fields, images = [], date = "") {
    const used = documentNames.get(target.path) ?? new Set();
    documentNames.set(target.path, used);
    const name = uniqueName(safeExportName(title, `${type}_${String(used.size + 1).padStart(2, "0")}`), used);
    const record = { category: target.path, type, title: title.trim() || name, date, fields: fields.filter(([, value]) => value?.trim()), assets: [], path: `${target.path}/文字/${name}.txt` };
    const seen = new Set();
    const counters = new Map();
    const sources = [...images, ...record.fields.flatMap(([, value]) => [
      ...markdownAssets(value),
      ...(/^(?:\/(?!\/)|https?:\/\/)\S+$/.test(value.trim()) && attachmentExtension.test(value.trim().split(/[?#]/)[0]) ? [[value.trim(), "附件"]] : []),
    ])];
    for (const [value, purpose, caption = ""] of sources) {
      const source = (value ?? "").trim();
      const key = purpose + "\0" + source;
      if (!source) continue;
      if (seen.has(key)) {
        const existing = record.assets.find(item => item.source === source && item.purpose === purpose);
        if (existing && !existing.caption) existing.caption = caption ?? "";
        continue;
      }
      seen.add(key);
      const local = localExportPath(source);
      const kind = purpose === "附件" ? "附件" : "图片";
      let path = "";
      if (local) {
        const extension = /\.[a-z0-9]+$/i.exec(local)?.[0].toLowerCase() ?? "";
        if (!(kind === "图片" ? imageExtension : attachmentExtension).test(local)) throw new Error("不支持的站内资源路径：" + source);
        const count = (counters.get(purpose) ?? 0) + 1;
        counters.set(purpose, count);
        path = `${target.path}/${kind}/${name}_${safeExportName(purpose)}_${String(count).padStart(2, "0")}${extension}`;
        plan.files.push({ category: target.path, type: purpose, title: record.title, path, source, local, size: 0 });
      }
      record.assets.push({ source, purpose, caption: caption ?? "", kind, path, external: local === null });
    }
    plan.documents.push(record);
    const assetPath = asset => asset.path ? "../" + asset.path.slice(target.path.length + 1) : asset.source;
    const imagePath = source => {
      const asset = record.assets.find(item => item.source === source && item.purpose === "正文图") ?? record.assets.find(item => item.source === source);
      return asset ? assetPath(asset) : source;
    };
    const text = [record.title, `所属栏目：${target.path}`, `内容类型：${type}`, ...(date ? [`日期：${date}`] : []), "",
      ...record.fields.map(([label, value]) => `${label}：\n${exportPlainText(value, imagePath)}\n`),
      ...(record.assets.length ? ["图片与附件：", ...record.assets.map(asset => `${asset.purpose}：${assetPath(asset)}${asset.caption ? `\n说明：${asset.caption}` : ""}${asset.external ? "\n站外资源，仅保留链接，未打包。" : ""}`)] : []),
    ].join("\n");
    const bytes = encoder.encode("\ufeff" + text.replace(/\r\n?/g, "\n").replaceAll("\n", "\r\n") + "\r\n");
    plan.files.push({ category: target.path, type: "文字", title: record.title, path: record.path, source: "", size: bytes.length, bytes });
  }

  const global = category("网站信息与首页");
  const team = category(content.sectionTitles.team || "团队成员");
  const research = category(content.sectionTitles.research || "研究方向");
  const outcomes = category(content.sectionTitles.outcomes || "研究成果");
  const education = category(content.customSections.find(item => item.id === "education")?.title || "人才培养");
  const news = category(content.sectionTitles.news || "团队动态");
  const contact = category(content.sectionTitles.contact || "联系我们");
  const other = category(content.sectionTitles.other || "其他");
  const roots = new Map([["team", team], ["research", research], ["outcomes", outcomes], ["education", education], ["news", news], ["contact", contact], ["other", other]]);
  const chrome = getSiteChrome(content);
  document(global, "网站信息", content.siteName, [["网站名称", content.siteName], ["单位", content.institution], ["联系信息", content.contact],
    ["团队英文名称", chrome.teamEnglishName], ["学校", chrome.universityName], ["学校主页", chrome.universityUrl], ["学院", chrome.schoolName], ["学院主页", chrome.schoolUrl],
    ["首页导航文字", chrome.homeLabel], ["首页介绍标题", chrome.homeIntroductionTitle], ["首页动态标题", chrome.homeNewsTitle],
    ["发表期刊标题", chrome.journalsTitle], ["发表期刊介绍", chrome.journalsIntro], ["页脚文字", chrome.footerCopyright], ["页脚地址", chrome.footerAddress]],
  [[chrome.teamLogo, "团队标志", chrome.imageSettings?.teamLogo?.caption], [chrome.universityLogo, "学校标志", chrome.imageSettings?.universityLogo?.caption], [chrome.schoolLogo, "学院标志", chrome.imageSettings?.schoolLogo?.caption]]);
  document(global, "首页介绍", content.hero.title || "首页介绍", [["英文标语", content.hero.eyebrow], ["副标题", content.hero.subtitle], ["团队介绍", content.hero.detail],
    ["推荐内容标签", content.hero.featureLabel], ["推荐标题", content.hero.featureTitle], ["推荐说明", content.hero.featureText]],
  [[content.hero.background, "首页背景", content.hero.imageSettings?.background?.caption], [content.hero.featureImage, "推荐图", content.hero.imageSettings?.featureImage?.caption]]);
  const pageLabels = { researchNote: "研究说明", focusTitle: "主题标题", focusIntro: "主题介绍", papersTitle: "论文标题", papersIntro: "论文介绍", relatedTitle: "相关内容标题", galleryTitle: "图片资料标题", galleryIntro: "图片资料介绍", tableTitle: "表格标题", tableIntro: "表格介绍", moreTitle: "更多内容标题" };
  const pageFields = Object.entries(content.pageText).map(([key, value]) => [pageLabels[key] ?? key, value]);
  if (pageFields.some(([, value]) => value.trim())) document(global, "公共页面文字", "公共页面文字", pageFields);
  for (const [id, target] of roots) {
    const intro = content.sectionIntros[id] || "";
    const background = content.backgrounds[id];
    if (intro || typeof background === "string" && background) document(target, "栏目介绍", target.title, [["栏目介绍", intro]], typeof background === "string" ? [[background, "栏目背景", content.backgrounds.imageSettings?.[id]?.caption]] : []);
  }
  document(contact, "联系信息", contact.title, Object.entries(content.contactDetails).map(([key, value]) => [({ person: "联系人", role: "职务", email: "邮箱", phone: "电话", address: "地址", extra: "补充说明" })[key] ?? key, value]));
  for (const member of content.members) document(team, "团队成员", member.name, [["职务", member.role], ["研究方向", member.focus], ["个人主页", member.url]], [[member.photo, "头像", member.imageSettings?.photo?.caption]]);

  function paper(target, item) {
    const purpose = /获奖|奖学金|荣誉/.test(target.path) ? "证书" : "配图";
    document(target, purpose === "证书" ? "获奖资料" : "图文条目", item.title, [["说明", item.description], ["链接", item.url]], [[item.image, purpose, item.imageSettings?.image?.caption]]);
  }
  function subsection(target, item) {
    const child = category(item.title, target);
    if (item.body || item.image || item.url) document(child, "子栏目介绍", item.title, [["正文", item.body], ["链接", item.url]], [[item.image, "栏目配图", item.imageSettings?.image?.caption]]);
    item.items.forEach(item => paper(child, item));
  }
  for (const direction of content.directions) {
    const target = category(direction.title, research);
    document(target, "研究方向", direction.title, [["英文名称", direction.english], ["简介", direction.summary], ["公式", direction.equation]], [[direction.image, "研究方向图", direction.imageSettings?.image?.caption]]);
    direction.topics.forEach(topic => document(target, "研究主题", topic.title, [["说明", topic.detail]], [[topic.image, "研究主题图", topic.imageSettings?.image?.caption]]));
    direction.papers.forEach(item => paper(target, item));
    direction.subsections.forEach(item => subsection(target, item));
  }
  let publications;
  function archiveDocuments(target, archive) {
    if (archive.description || archive.summary || archive.publicationIntro || archive.cover) document(target, "栏目介绍", archive.title, [["英文名称", archive.english], ["简介", archive.summary], ["说明", archive.description], ["论文介绍", archive.publicationIntro ?? ""]], [[archive.cover, "栏目封面", archive.imageSettings?.cover?.caption]]);
    archive.gallery.forEach(item => document(target, "图片资料", item.label, [["说明", item.caption]], [[item.image, /证书|奖状/.test(item.label + item.caption) ? "证书" : "资料图", item.imageSettings?.image?.caption ?? item.caption]]));
    if (archive.columns.length) {
      target.tables.push({ name: "原始表格", columns: archive.columns, rows: archive.rows });
      const index = archive.columns.findIndex(column => /题目|标题|名称|题名|title|name/i.test(column));
      archive.rows.forEach((row, rowIndex) => document(target, "表格条目", row[index >= 0 ? index : 0] || `表格条目_${rowIndex + 1}`, archive.columns.map((column, i) => [column, row[i] ?? ""])));
    }
    archive.newsArticles.forEach(article => document(target, "新闻稿", article.title, [["摘要", article.summary], ["正文", article.body], ["来源", article.source], ["原文链接", article.externalUrl], ["附件名称", article.attachmentName]],
      [[article.thumbnail, "封面", article.imageSettings?.thumbnail?.caption], ...markdownAssets(article.body), ...article.images.map(item => [item.image, "正文图", item.imageSettings?.image?.caption ?? item.caption]), [article.attachment, "附件", article.attachmentName]], article.date));
  }
  for (const archive of content.archives) {
    const root = roots.get(archive.homeAnchor) ?? other;
    const target = category(archive.title, root);
    if (archive.slug === "publications") publications = target;
    archiveDocuments(target, archive);
    archive.subsections.forEach(item => subsection(target, item));
  }
  for (const custom of content.customSections) {
    const target = custom.id === "education" ? education : category(custom.title);
    if (custom.intro || custom.body || custom.image) document(target, "栏目介绍", custom.title, [["英文名称", custom.english], ["简介", custom.intro], ["正文", custom.body]], [[custom.image, "栏目配图", custom.imageSettings?.image?.caption]]);
    custom.items.forEach(item => paper(target, item));
    custom.subsections.forEach(item => subsection(target, item));
  }
  const covers = getJournalCatalogue(content);
  if (covers.length) {
    const target = category("期刊封面", publications ?? outcomes);
    covers.forEach(cover => document(target, "期刊封面", cover.title, [["期次", cover.issue], ["说明", cover.imageLabel ?? ""], ["期刊主页", cover.sourceUrl], ["图片来源", cover.sourceImageUrl]], [[cover.image, "期刊封面", cover.imageLabel]]));
  }
  return plan;
}

function relativePath(path, base) { return base ? path.slice(base.length + 1) : path; }
function belongs(path, base) { return !base || path === base || path.startsWith(base + "/"); }

/** 总清单、各类清单、空文件夹和导出说明。返回 [{ name, bytes }]。 */
export function exportIndexEntries(plan, exportedAt) {
  function workbook(base, tables) {
    const documents = plan.documents.filter(item => belongs(item.category, base));
    const files = plan.files.filter(item => belongs(item.category, base));
    const contentRows = documents.map((item, index) => [index + 1, item.category, item.type, item.title, item.date,
      exportPlainText(item.fields.map(([, value]) => value).join("\n")).slice(0, 200), relativePath(item.path, base),
      item.assets.filter(asset => asset.kind === "图片").map(asset => asset.path ? relativePath(asset.path, base) : `站外：${asset.source}`).join("\n"),
      item.assets.filter(asset => asset.kind === "附件").map(asset => asset.path ? relativePath(asset.path, base) : `站外：${asset.source}`).join("\n"),
      item.fields.filter(([, value]) => /^https?:\/\/[^\s]+$/.test(value.trim())).map(([, value]) => value).join("\n")]);
    const fileRows = files.map((item, index) => [index + 1, item.category, item.type, item.title, item.path.split("/").at(-1), relativePath(item.path, base), item.size, item.source, "已打包"]);
    for (const document of documents) for (const asset of document.assets.filter(item => item.external)) fileRows.push([fileRows.length + 1, document.category, asset.purpose, document.title, "", "", null, asset.source, "站外资源，仅保留链接"]);
    return exportSpreadsheet([
      { name: "内容清单", columns: ["序号", "所属栏目", "内容类型", "标题 / 名称", "日期", "说明（节选）", "文字文件", "图片文件", "附件文件", "来源链接"], rows: contentRows, widths: [8, 30, 16, 45, 16, 55, 45, 50, 45, 50] },
      { name: "文件清单", columns: ["序号", "所属栏目", "文件类型 / 用途", "对应内容", "文件名", "相对路径", "大小（字节）", "原始地址", "状态"], rows: fileRows, widths: [8, 30, 18, 45, 50, 60, 16, 50, 25] },
      ...tables,
    ], exportedAt);
  }
  const entries = [{ name: "总清单.xlsx", bytes: workbook("", []) }];
  for (const category of plan.categories) {
    for (const name of ["文字", "图片", "附件"]) entries.push({ name: `${category.path}/${name}/`, bytes: new Uint8Array(0) });
    entries.push({ name: `${category.path}/内容清单.xlsx`, bytes: workbook(category.path, category.tables) });
  }
  const readme = `网站分类资料导出\r\n导出时间：${exportedAt.toISOString()}\r\n内容修订：${plan.revision}\r\n\r\n总清单和每类清单均包含内容清单与文件清单；父栏目包含其子栏目。路径相对于清单所在文件夹。\r\n文件清单统计文字、图片、附件，不重复列出 Excel 清单与本说明。\r\n图片按“内容标题_用途_序号.原扩展名”命名，原图字节保持不变。\r\n站外资源仅保留链接。空类别标明暂无内容。\r\n资料包用于查阅整理，恢复网站请使用 GitHub 仓库中的源文件。\r\n`;
  entries.push({ name: "导出说明.txt", bytes: encoder.encode("\ufeff" + readme) });
  return entries;
}
