import { notFound } from "next/navigation";
import { getSiteContent } from "../../../content";
import { appearanceStyle } from "../../../appearance";
import { resolveNewsArticleRoute } from "../../../news-routes";
import { NewsArticleContent } from "../../../news-articles";
import { publicPageMetadata, publicPages } from "../../../public-page-metadata";
import { SiteFooter, SiteHeader } from "../../../site-shell";

type NewsPageParams = { params: Promise<{ category: string; articleFile: string }> };

export function generateStaticParams() {
  return publicPages(getSiteContent()).flatMap(({ path }) => {
    const parts = /^\/info\/(\d+)\/(\d+\.htm)$/.exec(path);
    return parts ? [{ category: parts[1], articleFile: parts[2] }] : [];
  });
}

export default async function NewsArticlePage({ params }: NewsPageParams) {
  const { category, articleFile } = await params;
  const content = await getSiteContent();
  const resolved = resolveNewsArticleRoute(content, category, articleFile);
  if (!resolved) notFound();
  const { section, article } = resolved;
  return <main className="archive-page news-detail-page site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active={section.homeAnchor} />
    <NewsArticleContent section={section} article={article} newsRoutes={content.newsRoutes} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata({ params }: NewsPageParams) {
  const { category, articleFile } = await params;
  const content = await getSiteContent();
  if (!resolveNewsArticleRoute(content, category, articleFile)) return { robots: { index: false, follow: false } };
  return publicPageMetadata(content, `/info/${category}/${articleFile}`);
}
