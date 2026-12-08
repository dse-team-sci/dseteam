import type { NewsArticle } from "../app/content";

export type LoadedNewsArticle = Omit<NewsArticle, "legacyPaths">;
export type LegacyNewsPath = { category: string; path: string; number: string };
export type NewsRecord = {
  category: string;
  article: LoadedNewsArticle;
  legacyPaths: LegacyNewsPath[];
  meta: {
    category: string; id: string; file: string; folder: string | null; relativeFolder: string;
    dateSource: "front-matter" | "name" | "missing"; storedSlug: string; hasTitleField: boolean;
    generatedSlug?: string; generatedDate?: string;
  };
};

export const newsDirectory: string;
export const newsMediaPrefix: string;
export const legacyCategoryCodes: Record<string, string>;
export class NewsContentError extends Error {}
export function parseFrontMatter(source: string): { data: Record<string, unknown>; body: string; hasFrontMatter: boolean };
export function formatFrontMatterField(key: string, value: unknown): string;
export function stringifyArticleFile(fields: Record<string, unknown>, body: string): string;
export function addFrontMatterFields(source: string, fields: Record<string, unknown>): string;
export function slugFromTitle(title: string, category?: string): string;
export function isValidSlug(value: unknown): value is string;
export function newsArticleUrl(slug: string): string;
export function normalizeDate(value: unknown): string | null;
export function todayInChina(now?: Date): string;
export function isNewsArchive(archive: { slug: string; homeAnchor: string }): boolean;
export function readLegacyRoutes(newsRoutes: Record<string, string> | undefined): Map<string, LegacyNewsPath[]>;
export function loadNews(options?: { root?: string; content?: unknown; today?: string }): {
  site: unknown; records: NewsRecord[]; problems: string[]; warnings: string[]; categories: string[];
};
