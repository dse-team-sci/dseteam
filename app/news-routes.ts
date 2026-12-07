import type { ArchiveItem, NewsArticle, SiteContent } from "./content";

export type NewsRoutes = Record<string, string>;
export const newsCategoryIds = { events: "1011", updates: "1012" } as const;
type NewsArchiveSlug = keyof typeof newsCategoryIds;
const firstNewsNumber = 10001;

export class NewsRouteError extends Error {
  constructor(message: string, readonly status = 409) { super(message); }
}

function newsSlug(value: string): value is NewsArchiveSlug {
  return Object.hasOwn(newsCategoryIds, value);
}

function numericId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d*$/.test(value)
    && Number.isSafeInteger(Number(value)) && Number(value) >= firstNewsNumber;
}

export function newsRouteKey(slug: string, articleId: string): string {
  return `${slug}:${encodeURIComponent(articleId)}`;
}

export function findNewsRoutesValidationError(value: unknown): string | undefined {
  if (value === undefined) return;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "新闻编号注册表格式不正确";
  const used = new Set<string>();
  for (const [key, number] of Object.entries(value)) {
    const separator = key.indexOf(":");
    const slug = key.slice(0, separator);
    const encodedId = key.slice(separator + 1);
    if (separator < 1 || !newsSlug(slug) || !encodedId || !numericId(number)) return "新闻编号注册表条目不正确";
    try {
      const id = decodeURIComponent(encodedId);
      if (!id.trim() || newsRouteKey(slug, id) !== key) return "新闻编号对应的稿件标识不正确";
    } catch { return "新闻编号对应的稿件标识不正确"; }
    if (used.has(number)) return "同一新闻编号不能分配给不同稿件";
    used.add(number);
  }
}

function checkedRoutes(value: NewsRoutes | undefined): NewsRoutes {
  const error = findNewsRoutesValidationError(value);
  if (error) throw new NewsRouteError(error, error === "同一新闻编号不能分配给不同稿件" ? 409 : 400);
  return value ?? {};
}

// 删除后的记录也属于正式地址，合并与恢复均不能重新分配它们。
export function mergeNewsRoutes(current?: NewsRoutes, incoming?: NewsRoutes): NewsRoutes {
  const routes = { ...checkedRoutes(current) };
  const assigned = new Map(Object.entries(routes).map(([key, number]) => [number, key]));
  for (const [key, number] of Object.entries(checkedRoutes(incoming))) {
    if (Object.hasOwn(routes, key) && routes[key] !== number) throw new NewsRouteError("同一新闻稿的编号存在冲突，请核对线上编号后重新同步");
    if (assigned.has(number) && assigned.get(number) !== key) throw new NewsRouteError("同一新闻编号对应不同稿件，已停止同步，请先核对编号");
    routes[key] = number;
    assigned.set(number, key);
  }
  return routes;
}

// 本地文稿不能自行指定正式编号；只有线上已有的映射可以回传。
export function assertKnownNewsRoutes(current?: NewsRoutes, incoming?: NewsRoutes): void {
  mergeNewsRoutes(current, incoming);
  for (const key of Object.keys(incoming ?? {})) {
    if (!Object.hasOwn(current ?? {}, key)) throw new NewsRouteError("本地快照包含线上尚未分配的新闻编号，请从线上同步后重新提交");
  }
}

function compare(left: string, right: string): number { return left < right ? -1 : left > right ? 1 : 0; }

export function reconcileNewsRoutes(current: SiteContent, incoming: SiteContent, {
  allocate = false, acceptIncoming = false,
}: { allocate?: boolean; acceptIncoming?: boolean } = {}): SiteContent {
  const routes = mergeNewsRoutes(current.newsRoutes, acceptIncoming ? incoming.newsRoutes : undefined);
  if (allocate) {
    let last = firstNewsNumber - 1;
    for (const number of Object.values(routes)) last = Math.max(last, Number(number));
    const articles = incoming.archives.flatMap(section => newsSlug(section.slug)
      ? section.newsArticles.filter(article => article.status !== "draft").map(article => ({ section, article })) : []);
    articles.sort((left, right) => compare(left.article.date?.trim() ?? "", right.article.date?.trim() ?? "")
      || compare(left.section.slug, right.section.slug) || compare(left.article.id, right.article.id));
    for (const { section, article } of articles) {
      const key = newsRouteKey(section.slug, article.id);
      if (Object.hasOwn(routes, key)) continue;
      if (!Number.isSafeInteger(last + 1)) throw new NewsRouteError("新闻编号已超过可分配范围");
      routes[key] = String(++last);
    }
  }
  const next = { ...incoming };
  if (Object.keys(routes).length || current.newsRoutes !== undefined || (acceptIncoming && incoming.newsRoutes !== undefined)) next.newsRoutes = routes;
  else delete next.newsRoutes;
  return next;
}

export function newsArticlePath(slug: string, articleId: string, routes?: NewsRoutes): string | undefined {
  if (!slug.trim() || !articleId.trim() || ["__proto__", "prototype", "constructor"].includes(slug)) return;
  if (!newsSlug(slug)) return `/archive/${encodeURIComponent(slug)}/${encodeURIComponent(articleId)}`;
  if (!routes) return;
  const key = newsRouteKey(slug, articleId);
  if (!Object.hasOwn(routes, key) || !numericId(routes[key])) return;
  return `/info/${newsCategoryIds[slug]}/${routes[key]}.htm`;
}

export function resolveNewsArticleRoute(content: SiteContent, category: string, articleFile: string): {
  section: ArchiveItem; article: NewsArticle;
} | undefined {
  const slug = (Object.keys(newsCategoryIds) as NewsArchiveSlug[]).find(key => newsCategoryIds[key] === category);
  const match = /^([1-9]\d*)\.htm$/.exec(articleFile);
  if (!slug || !match || !numericId(match[1])) return;
  const section = content.archives.find(archive => archive.slug === slug);
  const article = section?.newsArticles.find(item => item.status !== "draft"
    && newsArticlePath(slug, item.id, content.newsRoutes) === `/info/${category}/${articleFile}`);
  if (section && article) return { section, article };
}
