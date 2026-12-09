import { notFound } from "next/navigation";
import { getSiteContent } from "../../content";
import { appearanceStyle } from "../../appearance";
import { NewsArticleContent } from "../../news-articles";
import { findNewsArticleBySlug, publishedNews } from "../../news-routes";
import { publicPageMetadata } from "../../public-page-metadata";
import { SiteFooter, SiteHeader } from "../../site-shell";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return publishedNews(getSiteContent()).map(({ article }) => ({ slug: article.slug }));
}

export default async function NewsArticlePage({ params }: Params) {
  const { slug } = await params;
  const content = getSiteContent();
  const found = findNewsArticleBySlug(content, slug);
  if (!found) notFound();
  const { section, article } = found;
  return <main className="archive-page news-detail-page site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active={section.homeAnchor} />
    <NewsArticleContent section={section} article={article} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return publicPageMetadata(getSiteContent(), `/news/${slug}`);
}
