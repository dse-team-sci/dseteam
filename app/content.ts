import { readFileSync } from "node:fs";
import path from "node:path";
import savedContent from "./saved-content.json";
import type { SiteChrome } from "./site-chrome";
import type { JournalCover } from "./journal-covers";
import type { ImageOwner } from "./image-settings";
import type { NewsRoutes } from "./news-routes";

export type PhotoLayout = { x: number; y: number; w: number; h: number };
export type GalleryItem = ImageOwner & { label: string; image: string; caption: string; layout?: PhotoLayout; layoutMobile?: PhotoLayout };
export type NewsArticle = ImageOwner & {
  id: string; title: string; date: string; summary: string; body: string; thumbnail: string;
  pinned?: boolean;
  images: Array<ImageOwner & { image: string; caption: string }>; attachment: string; attachmentName: string; source: string;
  status: "draft" | "published"; externalUrl: string;
};

export { isPublishedArticle } from "./home-news";
export type PaperItem = ImageOwner & { title: string; description: string; image: string; url: string; layout?: PhotoLayout; layoutMobile?: PhotoLayout };
export type TopicItem = ImageOwner & { title: string; detail: string; image: string };
export type SubsectionItem = ImageOwner & { id: string; title: string; body: string; image: string; url: string; items: PaperItem[] };
export type DirectionItem = ImageOwner & {
  slug: string; title: string; english: string; image: string; equation: string;
  summary: string; topics: TopicItem[]; papers: PaperItem[]; subsections: SubsectionItem[];
};
export type ArchiveItem = ImageOwner & {
  slug: string; group: string; homeAnchor: string; title: string; english: string;
  description: string; summary: string; publicationIntro?: string; cover: string; gallery: GalleryItem[];
  columns: string[]; rows: string[][]; subsections: SubsectionItem[]; newsArticles: NewsArticle[];
};
export type CustomSection = ImageOwner & {
  id: string; title: string; english: string; intro: string; body: string; image: string; items: PaperItem[]; subsections: SubsectionItem[];
};
export type Appearance = {
  bodyFont: "sans" | "serif" | "kai";
  headingFont: "sans" | "serif" | "kai";
  bodySize: number;
  lineHeight: number;
  heroTitleSize: number;
  sectionTitleSize: number;
  memberTextSize: number;
  directionTextSize: number;
  moduleTextSize: number;
  memberPhotoHeight: number;
  directionImageHeight: number;
  outcomeImageHeight: number;
  newsImageHeight: number;
  heroNewsImageHeight: number;
  detailImageHeight: number;
  topicImageHeight: number;
  paperImageHeight: number;
  galleryImageHeight: number;
  imageFit: "cover" | "contain";
};
export type SiteContent = {
  newsRoutes?: NewsRoutes;
  siteName: string; institution: string; contact: string;
  siteChrome?: SiteChrome;
  journalCovers?: JournalCover[];
  contactDetails: { person: string; role: string; email: string; phone: string; address: string; extra: string };
  hero: ImageOwner & { eyebrow: string; title: string; subtitle: string; detail: string; background: string; backgroundVisibility: number;
    featureLabel: string; featureTitle: string; featureText: string; featureImage: string; featureTargetSlug: string; featureArticleId: string; };
  sectionTitles: { team: string; research: string; outcomes: string; news: string; other: string; contact: string };
  sectionIntros: { team: string; research: string; outcomes: string; news: string; other: string; contact: string };
  pageText: {
    researchNote: string; focusTitle: string; focusIntro: string; papersTitle: string;
    papersIntro: string; relatedTitle: string; galleryTitle: string; galleryIntro: string;
    tableTitle: string; tableIntro: string; moreTitle: string;
  };
  backgrounds: ImageOwner & { team: string; outcomes: string; news: string; other: string };
  backgroundVisibility: { team: number; outcomes: number; news: number; other: number };
  appearance: Appearance;
  appearanceMobile: Appearance;
  members: Array<ImageOwner & { name: string; role: string; focus: string; url: string; photo: string }>;
  directions: DirectionItem[];
  archives: ArchiveItem[];
  customSections: CustomSection[];
};

type StoredArchive = Omit<ArchiveItem, "newsArticles"> & { newsArticles: Omit<NewsArticle, "body">[] };
type StoredSiteContent = Omit<SiteContent, "archives"> & { archives: StoredArchive[] };

function readMarkdown(file: string) {
  const segments = file.split("/");
  if (!file.endsWith(".md") || segments.some(segment => !segment || segment === "." || segment === ".." || segment.includes("\\"))) {
    throw new Error(`Markdown 文件路径无效 ${file}`);
  }
  return readFileSync(path.join(process.cwd(), "content", ...segments), "utf8");
}

function restoreMarkdown(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(restoreMarkdown);
  if (!value || typeof value !== "object") return value;
  const entries = Object.entries(value);
  if (entries.length === 1 && entries[0][0] === "markdownFile" && typeof entries[0][1] === "string") {
    return readMarkdown(entries[0][1]);
  }
  return Object.fromEntries(entries.map(([key, child]) => [key, restoreMarkdown(child)]));
}

function newsBody(slug: string, articleId: string) {
  if (!slug || slug === "." || slug === ".." || !articleId || articleId === "." || articleId === "..") {
    throw new Error("新闻栏目或稿件标识无效");
  }
  const file = `news/${encodeURIComponent(slug)}/${encodeURIComponent(articleId)}.md`;
  const body = readMarkdown(file);
  if (!body.trim()) throw new Error(`新闻 Markdown 正文为空 ${file}`);
  return body;
}

export function getSiteContent(): SiteContent {
  const content = restoreMarkdown(savedContent) as StoredSiteContent;
  const archives = content.archives.map(archive => ({
    ...archive,
    newsArticles: archive.newsArticles.map(article => ({
      ...article,
      body: newsBody(archive.slug, article.id),
    })),
  }));
  return { ...content, archives };
}
