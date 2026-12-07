import { publicPageMetadata } from "../../../public-page-metadata";
import { notFound } from "next/navigation";
import { getSiteContent, isPublishedArticle } from "../../../content";
import { newsArticlePath } from "../../../news-routes";
import { isHomeNewsArchive } from "../../../home-news";
import { appearanceStyle } from "../../../appearance";
import { NewsArticleContent } from "../../../news-articles";
import { StaticRedirect } from "../../../static-redirect";
import { SiteFooter, SiteHeader } from "../../../site-shell";

export function generateStaticParams() {
  const content = getSiteContent();
  return content.archives.filter(isHomeNewsArchive).flatMap(section =>
    section.newsArticles.filter(article => isPublishedArticle(article) && newsArticlePath(section.slug, article.id, content.newsRoutes))
      .map(article => ({ slug: section.slug, articleId: article.id })),
  );
}

export default async function NewsArticlePage({ params }: { params: Promise<{ slug: string; articleId: string }> }) {
  const { slug, articleId } = await params;
  const content = await getSiteContent();
  const section = content.archives.find((item) => item.slug === slug);
  const article = section?.newsArticles.find((item) => item.id === articleId);
  if (!section || !isHomeNewsArchive(section) || !article || !isPublishedArticle(article)) notFound();
  const path = newsArticlePath(slug, articleId, content.newsRoutes);
  if (!path) notFound();
  if (slug === "events" || slug === "updates") return <StaticRedirect path={path} label="查看新闻" />;
  return <main className="archive-page news-detail-page site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active={section.homeAnchor} />
    <NewsArticleContent section={section} article={article} newsRoutes={content.newsRoutes} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; articleId: string }> }) {
  const { slug, articleId } = await params;
  const content = await getSiteContent();
  return publicPageMetadata(content, newsArticlePath(slug, articleId, content.newsRoutes) ?? `/archive/${encodeURIComponent(slug)}/${encodeURIComponent(articleId)}`);
}
