import { Lexer, type Token, type Tokens } from "marked";
import type { PaperItem, SiteContent, SubsectionItem } from "./content";
import { isHomeNewsArchive, isPublishedArticle, newsArticleHref, newsArticleTitle } from "./home-news";
import { publicationColumnIndices } from "./publication-links";
import { publicationIntroduction, selectJournalCovers } from "./journal-covers";
import { getSiteChrome } from "./site-chrome";

import type { SearchDocument, SearchResultType } from "./site-search-query";

function resultType(id: string, href: string): SearchResultType {
  if (href === "/team") return "team";
  if (href.startsWith("/archive/publications") || /^direction-\d+-papers-/.test(id)) return "publications";
  if (href.startsWith("/research")) return "research";
  if (href.startsWith("/archive/projects")) return "projects";
  if (href.startsWith("/archive/awards") || href.startsWith("/custom/education/education-student-awards")) return "awards";
  if (href === "/news" || /^\/archive\/(?:events|updates)(?:\/|$|#)/.test(href) || /^\/info\/(?:1011|1012)\/\d+\.htm$/.test(href)) return "news";
  if (href.startsWith("/custom/education")) return "education";
  return "pages";
}

function tokenText(token: Token): string {
  switch (token.type) {
    case "space": case "hr": case "br": return "\n";
    case "image": return "";
    case "html": return (token as Tokens.HTML).text.replace(/<[^>]*>/g, " ");
    case "list": return (token as Tokens.List).items.map((item) => item.tokens.map(tokenText).join("")).join("\n");
    case "table": {
      const table = token as Tokens.Table;
      return [table.header, ...table.rows].map((row) => row.map((cell) => cell.tokens.map(tokenText).join("")).join(" ")).join("\n");
    }
    default: {
      const value = token as Token & { tokens?: Token[]; text?: string };
      return value.tokens ? value.tokens.map(tokenText).join("") : value.text ?? "";
    }
  }
}

function cleanText(value: string) {
  return value.normalize("NFKC")
    .replace(/https?:\/\/[^\s<>]+/gi, " ")
    .replace(/\/api\/(?:media|news-file)\/[^\s<>]+/gi, " ")
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
}

// Follow the same Markdown lexer as the public renderer; links contribute their
// visible labels, while image sources, attachment keys and hidden fields do not.
export function searchPlainText(source: string) {
  return cleanText(Lexer.lex(source || "", { gfm: true, breaks: true }).map(tokenText).join("\n"));
}

export function buildSearchIndex(content: SiteContent): SearchDocument[] {
  const documents: SearchDocument[] = [];
  const seen = new Set<string>();
  const chrome = getSiteChrome(content);
  const add = (id: string, title: string, body: string, href: string, section: string) => {
    const cleanTitle = searchPlainText(title);
    const text = searchPlainText(body);
    if (!cleanTitle && !text) return;
    const key = [href, cleanTitle, text].join("\u0000");
    if (seen.has(key)) return;
    seen.add(key);
    documents.push({ id, title: cleanTitle || searchPlainText(section), section: searchPlainText(section), href, text, type: content.archives.some(archive => isHomeNewsArchive(archive) && (href === `/archive/${encodeURIComponent(archive.slug)}` || href.startsWith(`/archive/${encodeURIComponent(archive.slug)}/`))) ? "news" : resultType(id, href) });
  };
  const addBody = (id: string, title: string, source: string, href: string, section: string, splitParagraphs = false) => {
    const rest: string[] = [];
    let group = section;
    for (const [index, token] of Lexer.lex(source || "", { gfm: true, breaks: true }).entries()) {
      if (token.type === "heading") {
        group = `${section} / ${tokenText(token)}`;
        if (!splitParagraphs) rest.push(token.raw);
      } else if (token.type === "list") {
        for (const [itemIndex, item] of (token as Tokens.List).items.entries()) {
          const text = cleanText(item.tokens.map(tokenText).join(""));
          if (text) add(`${id}-list-${index}-${itemIndex}`, text, "", href, group);
        }
      } else if (splitParagraphs && token.type === "paragraph" && group !== section) {
        const text = cleanText(tokenText(token));
        if (text) add(`${id}-record-${index}`, text, "", href, group);
      } else {
        rest.push(token.raw);
      }
    }
    if (rest.some((text) => text.trim())) add(id, title, rest.join("\n"), href, section);
  };
  const addItems = (id: string, items: PaperItem[], href: string, section: string, research = false, imageHref = href) => {
    const presets = new Set(["代表论文", "关键方法图", "研究结果", "新图片"]);
    items.forEach((item, index) => {
      if (research && presets.has(item.title.trim()) && !item.description.trim() && !item.image.trim() && !item.url.trim()) return;
      if (item.title.trim() || item.description.trim()) add(`${id}-item-${index}`, item.title, item.description, item.image.trim() ? imageHref : href, section);
    });
  };
  const addSubsections = (id: string, items: SubsectionItem[], href: string, section: string, education = false) => {
    items.forEach((item, index) => {
      const target = education ? `/custom/education/${encodeURIComponent(item.id)}` : `${href}#subsection-${encodeURIComponent(item.id)}`;
      const category = `${section} / ${item.title}`;
      addBody(`${id}-subsection-${index}`, item.title, item.body, target, category, item.id === "education-student-awards");
      const imagesHref = education && item.id === "education-student-awards" ? `${target}/images` : target;
      addItems(`${id}-subsection-${index}`, item.items, target, category, false, imagesHref);
    });
  };

  add("home", chrome.homeIntroductionTitle, [content.siteName, content.institution, content.hero.detail].join("\n\n"), "/", chrome.homeLabel);
  for (const kind of ["team", "research", "outcomes", "news"] as const) {
    if (content.sectionIntros[kind].trim()) add(`overview-${kind}`, content.sectionTitles[kind], content.sectionIntros[kind], `/${kind}`, content.sectionTitles[kind]);
  }
  content.members.forEach((member, index) => add(`member-${index}`, member.name, [member.role, member.focus].join("\n\n"), "/team", content.sectionTitles.team));
  content.directions.forEach((direction, index) => {
    const href = `/research/${encodeURIComponent(direction.slug)}`;
    const category = `${content.sectionTitles.research} / ${direction.title}`;
    add(`direction-${index}`, direction.title, [direction.summary, direction.equation, content.pageText.researchNote].join("\n\n"), href, content.sectionTitles.research);
    direction.topics.forEach((topic, topicIndex) => {
      if (topic.title.trim() || topic.detail.trim()) add(`direction-${index}-topic-${topicIndex}`, topic.title, topic.detail, href, category);
    });
    addItems(`direction-${index}-papers`, direction.papers, href, category, true);
    addSubsections(`direction-${index}`, direction.subsections, href, category);
    if (content.pageText.focusIntro.trim() || content.pageText.papersIntro.trim()) {
      add(`direction-${index}-extra`, direction.title, [content.pageText.focusIntro, content.pageText.papersIntro].join("\n\n"), href, category);
    }
  });
  content.archives.forEach((archive, index) => {
    if (["other", "more"].includes(archive.slug) || archive.homeAnchor === "other") return;
    const href = `/archive/${encodeURIComponent(archive.slug)}`;
    const parent = content.sectionTitles[archive.homeAnchor as keyof SiteContent["sectionTitles"]] || archive.group;
    const category = `${parent} / ${archive.title}`;
    const newsArchive = isHomeNewsArchive(archive);
    const published = newsArchive ? archive.newsArticles.filter(isPublishedArticle) : [];
    const journalCovers = selectJournalCovers(archive, content);
    const introduction = archive.description.trim() ? archive.description : archive.summary;
    const body = newsArchive ? archive.description || (!published.length ? archive.summary : "")
      : archive.slug === "publications" && archive.publicationIntro !== undefined ? archive.publicationIntro
        : journalCovers.length > 0 ? publicationIntroduction(archive) : introduction;
    addBody(`archive-${index}`, archive.title, body, href, parent);
    if (newsArchive) {
      published.forEach((article, articleIndex) => {
        const articleHref = newsArticleHref(archive, article, content.newsRoutes);
        if (!articleHref) return;
        const isPdf = article.attachment.toLowerCase().split("?")[0].endsWith(".pdf");
        const images = !isPdf ? article.images.filter((item) => item.image && !article.body.includes(item.image)).map((item) => item.caption) : [];
        add(`archive-${index}-article-${articleIndex}`, newsArticleTitle(article),
          [article.date, article.source, !isPdf ? article.body : "", ...images].join("\n\n"), articleHref, category);
      });
    }
    const { titleIndex, linkIndex } = publicationColumnIndices(archive.columns);
    const namedIndex = archive.columns.findIndex((column) => /名称|标题|题目/.test(column));
    archive.rows.forEach((row, rowIndex) => {
      const visible = row.map((cell, cellIndex) => cellIndex === linkIndex ? "" : searchPlainText(cell));
      if (!visible.some(Boolean)) return;
      const title = visible[titleIndex >= 0 ? titleIndex : namedIndex >= 0 ? namedIndex : 0] || archive.title;
      add(`archive-${index}-row-${rowIndex}`, title, visible.filter(Boolean).join(" · "), href, category);
    });
    archive.gallery.forEach((item, galleryIndex) => {
      if (!item.image.trim() && !item.caption.trim()) return;
      add(`archive-${index}-gallery-${galleryIndex}`, item.label, item.caption, archive.slug === "awards" && item.image.trim() ? `${href}/images` : href, category);
    });
    addSubsections(`archive-${index}`, archive.subsections, href, category);
    if (content.pageText.galleryIntro.trim() || content.pageText.tableIntro.trim()) {
      add(`archive-${index}-extra`, archive.title, [content.pageText.galleryIntro, content.pageText.tableIntro].join("\n\n"), href, category);
    }
    journalCovers.forEach((cover, coverIndex) => add(`archive-${index}-journal-${coverIndex}`, cover.title, "", "/archive/publications/journals", `${category} / ${chrome.journalsTitle}`));
  });
  content.customSections.forEach((section, index) => {
    if (["other", "more"].includes(section.id)) return;
    const href = `/custom/${encodeURIComponent(section.id)}`;
    addBody(`custom-${index}`, section.title, [section.intro, section.body].join("\n\n"), href, section.title);
    addItems(`custom-${index}`, section.items, href, section.title);
    addSubsections(`custom-${index}`, section.subsections, href, section.title, section.id === "education");
  });
  const contactFields = ["person", "role", "email", "phone", "address", "extra"] as const;
  add("contact", content.sectionTitles.contact, [content.sectionIntros.contact, content.contact, ...contactFields.map((key) => content.contactDetails[key]), chrome.footerAddress].join("\n\n"), "/contact", content.sectionTitles.contact);
  return documents;
}
