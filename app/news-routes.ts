import type { ArchiveItem, NewsArticle, SiteContent } from "./content";

type LocatedNews = { section: ArchiveItem; article: NewsArticle };

/** 新闻正式网址：/news/<slug>。 */
export function newsArticlePath(article: Pick<NewsArticle, "slug">): string | undefined {
  return article.slug ? `/news/${article.slug}` : undefined;
}

export function publishedNews(content: SiteContent): LocatedNews[] {
  return content.archives.flatMap(section => section.newsArticles
    .filter(article => article.status !== "draft" && article.slug)
    .map(article => ({ section, article })));
}

export function findNewsArticleBySlug(content: SiteContent, slug: string): LocatedNews | undefined {
  return publishedNews(content).find(item => item.article.slug === slug);
}
