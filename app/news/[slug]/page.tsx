import { notFound } from "next/navigation";
import { getSiteContent } from "../../content";
import { appearanceStyle } from "../../appearance";
import { NewsArticleContent } from "../../news-articles";
import { findNewsArticleBySlug, newsRedirects, publishedNews } from "../../news-routes";
import { publicPageMetadata, redirectPageMetadata } from "../../public-page-metadata";
import { SiteFooter, SiteHeader } from "../../site-shell";
import { StaticRedirect } from "../../static-redirect";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  const content = getSiteContent();
  const slugs = [
    ...publishedNews(content).map(({ article }) => article.slug),
    ...newsRedirects(content).flatMap(({ from }) => from.startsWith("/news/") ? [from.slice("/news/".length)] : []),
  ];
  return [...new Set(slugs)].map(slug => ({ slug }));
}

export default async function NewsArticlePage({ params }: Params) {
  const { slug } = await params;
  const content = getSiteContent();
  const found = findNewsArticleBySlug(content, slug);
  if (!found) notFound();
  const { section, article, canonical } = found;
  if (!canonical) return <StaticRedirect path={`/news/${article.slug}`} label={article.title} />;
  return <main className="archive-page news-detail-page site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active={section.homeAnchor} />
    <NewsArticleContent section={section} article={article} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const content = getSiteContent();
  const found = findNewsArticleBySlug(content, slug);
  if (found && !found.canonical) return redirectPageMetadata(content, `/news/${found.article.slug}`, found.article.title);
  return publicPageMetadata(content, `/news/${slug}`);
}
