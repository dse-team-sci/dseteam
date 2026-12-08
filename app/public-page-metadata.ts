import type { Metadata, MetadataRoute } from "next";
import type { ArchiveItem, SiteContent } from "./content";
import { isHomeNewsArchive, isPublishedArticle, newsArticleHref, newsArticleTitle } from "./home-news";
import { getSiteChrome, resolveSiteChromeImage } from "./site-chrome";
import { publicationIntroduction, selectJournalCovers } from "./journal-covers";
import { searchPlainText } from "./site-search";
import { newsArticleExcerpt, newsArticlePreviewImage } from "./news-excerpt";

import { sitePagePath, sitePath } from "./site-path";

const defaultSiteOrigin = "https://dse-team-sci.github.io";

export function siteOrigin(configured = process.env.SITE_ORIGIN) {
  try {
    const url = new URL(configured || defaultSiteOrigin);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) return url.origin;
  } catch { /* Keep a usable canonical URL when deployment configuration is absent. */ }
  return defaultSiteOrigin;
}

type PublicPage = { path: string; title: string; description: string; image?: string; articleDate?: string; redirect?: boolean };
const hiddenSlugs = new Set(["other", "more"]);

export function publicPages(content: SiteContent): PublicPage[] {
  const chrome = getSiteChrome(content);
  const pages: PublicPage[] = [];
  const add = (path: string, title: string, description: string, image?: string) => {
    pages.push({ path, title, description, image });
  };
  add("/", chrome.homeLabel, content.hero.detail, content.hero.featureImage || content.hero.background);
  const summaries = {
    team: "团队教师的学术背景、研究领域与个人主页。",
    research: "团队的研究方向、主要研究内容与代表性论文。",
    outcomes: "团队发表的论文著作、承担的科研项目、专利与获奖成果。",
    news: "团队学术进展、交流活动与学生竞赛动态。",
    contact: "团队的联系人员、电子邮箱与所在地址。",
  };
  for (const kind of ["team", "research", "outcomes", "news", "contact"] as const) {
    add(`/${kind}`, content.sectionTitles[kind], content.sectionIntros[kind] || summaries[kind]);
  }
  for (const direction of content.directions) {
    add(`/research/${encodeURIComponent(direction.slug)}`, direction.title, direction.summary || `${direction.title}的研究内容、方法与代表性成果。`, direction.image);
  }
  for (const archive of content.archives) {
    if (hiddenSlugs.has(archive.slug) || archive.homeAnchor === "other") continue;
    const path = `/archive/${encodeURIComponent(archive.slug)}`;
    add(path, archive.title, archiveDescription(archive, content), archive.cover);
    if (archive.slug === "awards") add(`${path}/images`, `${archive.title}图片`, `查看${archive.title}的证书与图片资料。`, archive.gallery.find((item) => item.image)?.image || archive.cover);
    if (archive.slug === "publications") add(`${path}/journals`, chrome.journalsTitle, `查看${content.siteName}已发表论文的期刊封面与期刊信息。`);
    if (!isHomeNewsArchive(archive)) continue;
    for (const article of archive.newsArticles.filter(isPublishedArticle)) {
      const articlePath = newsArticleHref(archive, article);
      if (!articlePath) continue;
      const title = newsArticleTitle(article);
      const isPdfRedirect = article.attachment.startsWith("/assets/uploads/") && article.attachment.toLowerCase().split("?")[0].endsWith(".pdf");
      pages.push({ path: articlePath, title, description: (!isPdfRedirect ? newsArticleExcerpt(article, 160) : "") || `${title}，${archive.title}。`, image: newsArticlePreviewImage(article)?.src,
        articleDate: /^\d{4}-\d{2}-\d{2}$/.test(article.date) ? article.date : undefined, redirect: isPdfRedirect });
    }
  }
  for (const section of content.customSections) {
    if (hiddenSlugs.has(section.id)) continue;
    const path = `/custom/${encodeURIComponent(section.id)}`;
    add(path, section.title, section.intro || section.body || `${content.siteName}的${section.title}资料。`, section.image);
    // Only education subsections have independent public routes.
    if (section.id !== "education") continue;
    for (const item of section.subsections) {
      const detailPath = `${path}/${encodeURIComponent(item.id)}`;
      add(detailPath, item.title, item.body || `${section.title}：${item.title}的介绍与资料。`, item.image);
      if (item.id === "education-student-awards") add(`${detailPath}/images`, `${item.title}图片`, `查看${item.title}的证书与图片资料。`, item.items.find((entry) => entry.image)?.image);
    }
  }
  return pages;
}

function archiveDescription(archive: ArchiveItem, content: SiteContent) {
  const fallback = `${archive.title}的介绍、条目与相关资料。`;
  // Match the visible introduction; cleared fields and legacy news summaries
  // must not reappear in search-engine descriptions or shared link previews.
  if (isHomeNewsArchive(archive)) {
    return archive.description.trim() ? archive.description
      : archive.newsArticles.some(isPublishedArticle) ? fallback : archive.summary.trim() || fallback;
  }
  const introduction = archive.slug === "publications" && archive.publicationIntro !== undefined
    ? archive.publicationIntro
    : selectJournalCovers(archive, content).length > 0 ? publicationIntroduction(archive)
      : archive.description.trim() ? archive.description : archive.summary;
  return introduction.trim() || fallback;
}

export function publicPageMetadata(content: SiteContent, path: string): Metadata {
  const page: PublicPage | undefined = path === "/search"
    ? { path, title: "站内搜索", description: "按关键词和内容类型查找团队成员、研究方向、论文、项目、获奖、人才培养与团队动态。" }
    : publicPages(content).find((item) => item.path === path);
  const siteName = searchPlainText(content.siteName);
  if (!page) return { title: `${path === "/search" ? "站内搜索" : "页面"}｜${siteName}`, robots: { index: false, follow: path === "/search" } };
  const title = path === "/" ? siteName : `${searchPlainText(page.title)}｜${siteName}`;
  const plainDescription = searchPlainText(page.description) || `${searchPlainText(page.title)}，${siteName}。`;
  const descriptionCharacters = Array.from(plainDescription);
  const description = descriptionCharacters.length > 160 ? `${descriptionCharacters.slice(0, 159).join("")}…` : plainDescription;
  const canonical = new URL(sitePagePath(path), siteOrigin()).href;
  const image = resolveSiteChromeImage(page.image || "") || resolveSiteChromeImage(getSiteChrome(content).universityLogo);
  const images = image ? [{ url: new URL(sitePath(image), siteOrigin()).href, alt: searchPlainText(page.title) }] : undefined;
  return {
    title, description, alternates: { canonical }, robots: { index: path !== "/search" && !page.redirect, follow: true },
    openGraph: { title, description, url: canonical, siteName, locale: "zh_CN", images,
      ...(page.articleDate ? { type: "article", publishedTime: page.articleDate } : { type: "website" }) },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images?.map((item) => item.url) },
  };
}

/** 旧地址跳转页：canonical 指向新网址，不进入搜索索引。 */
export function redirectPageMetadata(content: SiteContent, target: string, title: string): Metadata {
  const canonical = new URL(sitePagePath(target), siteOrigin()).href;
  return {
    title: `${searchPlainText(title)}｜${searchPlainText(content.siteName)}`,
    alternates: { canonical },
    robots: { index: false, follow: true },
  };
}

export function publicSitemap(content: SiteContent): MetadataRoute.Sitemap {
  return [...new Set(publicPages(content).filter((page) => !page.redirect).map((page) => page.path))]
    .map((path) => ({ url: new URL(sitePagePath(path), siteOrigin()).href }));
}
