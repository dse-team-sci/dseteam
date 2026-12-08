import type { ArchiveItem, NewsArticle, SiteContent } from "./content";

/** 旧站新闻编号注册表，键为“栏目:稿件标识”，值为 /info/<栏目编号>/<编号>.htm 中的编号。只读，不再为新稿分配。 */
export type NewsRoutes = Record<string, string>;
export const newsCategoryIds = { events: "1011", updates: "1012" } as const;

type LocatedNews = { section: ArchiveItem; article: NewsArticle };
export type NewsRedirect = { from: string; to: string; title: string };

/** 新闻正式网址：/news/<slug>。 */
export function newsArticlePath(article: Pick<NewsArticle, "slug">): string | undefined {
  return article.slug ? `/news/${article.slug}` : undefined;
}

export function publishedNews(content: SiteContent): LocatedNews[] {
  return content.archives.flatMap(section => section.newsArticles
    .filter(article => article.status !== "draft" && article.slug)
    .map(article => ({ section, article })));
}

export function findNewsArticleBySlug(content: SiteContent, slug: string): (LocatedNews & { canonical: boolean }) | undefined {
  for (const item of publishedNews(content)) {
    if (item.article.slug === slug) return { ...item, canonical: true };
  }
  for (const item of publishedNews(content)) {
    if (item.article.aliases.includes(slug)) return { ...item, canonical: false };
  }
}

/** 所有需要跳转到正式网址的旧地址：改过的 slug、旧站 .htm 编号地址和 /archive/<栏目>/<稿件标识>。 */
export function newsRedirects(content: SiteContent): NewsRedirect[] {
  const redirects: NewsRedirect[] = [];
  for (const { section, article } of publishedNews(content)) {
    const to = `/news/${article.slug}`;
    const add = (from: string) => { if (from !== to) redirects.push({ from, to, title: article.title }); };
    for (const alias of article.aliases) add(`/news/${alias}`);
    for (const path of article.legacyPaths) add(path);
    if (article.legacyPaths.length) {
      const categories = new Set([section.slug, ...article.legacyPaths.flatMap(path => {
        const code = /^\/info\/(\d+)\//.exec(path)?.[1];
        return Object.entries(newsCategoryIds).filter(([, id]) => id === code).map(([slug]) => slug);
      })]);
      for (const category of categories) add(`/archive/${encodeURIComponent(category)}/${encodeURIComponent(article.id)}`);
    }
  }
  return redirects;
}

export function findNewsRedirect(content: SiteContent, from: string): NewsRedirect | undefined {
  return newsRedirects(content).find(item => item.from === from);
}
