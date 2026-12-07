import type { ArchiveItem, NewsArticle } from "./content";
import { newsArticlePath, type NewsRoutes } from "./news-routes";
import { resolveSiteChromeImage } from "./site-chrome";

import { imageSettings, type ImageSettings } from "./image-settings";

export type HomeNewsItem = {
  settings?: ImageSettings;
  pinned?: boolean;
  title: string; date: string; href: string; thumbnail: string;
  archiveIndex: number; articleIndex: number;
};

const homeNewsLimit = 5;
const homeNewsArchiveSlugs = new Set(["events", "updates"]);
const nonNewsArchiveSlugs = new Set(["publications", "projects", "awards", "patents", "more"]);

export function isHomeNewsArchive(section: ArchiveItem) {
  return homeNewsArchiveSlugs.has(section.slug) || section.homeAnchor === "news" && !nonNewsArchiveSlugs.has(section.slug);
}

export function isPublishedArticle(article: NewsArticle) {
  return article.status !== "draft";
}

export function newsArticleTitle(article: NewsArticle) {
  return article.title.trim() || "未命名新闻稿";
}

export function newsArticleHref(section: ArchiveItem, article: NewsArticle, routes?: NewsRoutes) {
  return isPublishedArticle(article) ? newsArticlePath(section.slug, article.id, routes) : undefined;
}

export function compareNewsArticles(a: Pick<NewsArticle, "date" | "pinned">, b: Pick<NewsArticle, "date" | "pinned">) {
  const pinnedOrder = Number(b.pinned === true) - Number(a.pinned === true);
  return pinnedOrder || (b.date?.trim() ?? "").localeCompare(a.date?.trim() ?? "");
}

export function selectArchiveNewsArticles(section: ArchiveItem, routes?: NewsRoutes, privatePreview = false): { article: NewsArticle; articleIndex: number }[] {
  if (!isHomeNewsArchive(section)) return [];
  return section.newsArticles.flatMap((article, articleIndex) => isPublishedArticle(article) && (privatePreview || newsArticleHref(section, article, routes)) ? [{ article, articleIndex }] : [])
    .sort((a, b) => compareNewsArticles(a.article, b.article))
    .slice(0, homeNewsLimit);
}

export function selectHomeNews(archives: ArchiveItem[], routes?: NewsRoutes, privatePreview = false): HomeNewsItem[] {
  return archives.flatMap((section, archiveIndex) => isHomeNewsArchive(section)
    ? section.newsArticles.flatMap((article, articleIndex) => isPublishedArticle(article) && (privatePreview || newsArticleHref(section, article, routes))
      ? [{
        title: newsArticleTitle(article),
        date: article.date?.trim() ?? "",
        ...(article.pinned !== undefined ? { pinned: article.pinned } : {}),
        href: newsArticleHref(section, article, routes) ?? "",
        thumbnail: resolveSiteChromeImage(article.thumbnail ?? "") ?? "",
        ...(imageSettings(article, "thumbnail") ? { settings: imageSettings(article, "thumbnail") } : {}),
        archiveIndex,
        articleIndex,
      }]
      : [])
    : [])
    .sort(compareNewsArticles)
    .slice(0, homeNewsLimit);
}

export function selectHomeNewsPictures(news: readonly HomeNewsItem[]): HomeNewsItem[] {
  return news.slice(0, homeNewsLimit).flatMap((item) => {
    const thumbnail = resolveSiteChromeImage(item.thumbnail);
    return thumbnail ? [{ ...item, thumbnail }] : [];
  }).slice(0, homeNewsLimit);
}

export function selectArchiveNewsPictures(section: ArchiveItem, archiveIndex: number, routes?: NewsRoutes, privatePreview = false): (HomeNewsItem & { sourceImageField: string })[] {
  if (!isHomeNewsArchive(section)) return [];
  return section.newsArticles.flatMap((article, articleIndex) => {
    if (!isPublishedArticle(article) || (!privatePreview && !newsArticleHref(section, article, routes))) return [];
    const thumbnail = resolveSiteChromeImage(article.thumbnail ?? "");
    const picture = thumbnail
      ? { thumbnail, sourceImageField: "thumbnail", ...(imageSettings(article, "thumbnail") ? { settings: imageSettings(article, "thumbnail") } : {}) }
      : article.images.flatMap((entry, imageIndex) => {
        const image = resolveSiteChromeImage(entry.image);
        return image ? [{ thumbnail: image, sourceImageField: `images.${imageIndex}.image`, ...(imageSettings(entry) ? { settings: imageSettings(entry) } : {}) }] : [];
      })[0];
    return picture ? [{
      title: newsArticleTitle(article),
      date: article.date?.trim() ?? "",
      ...(article.pinned !== undefined ? { pinned: article.pinned } : {}),
      href: newsArticleHref(section, article, routes) ?? "",
      ...picture,
      archiveIndex,
      articleIndex,
    }] : [];
  }).sort(compareNewsArticles).slice(0, homeNewsLimit);
}
