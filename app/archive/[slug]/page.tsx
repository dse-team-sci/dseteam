import { publicPageMetadata } from "../../public-page-metadata";
import { notFound } from "next/navigation";
import { getSiteContent } from "../../content";
import { appearanceStyle } from "../../appearance";
import { ArchiveDetailContent } from "../../archive-detail-content";
import { SiteFooter, SiteHeader } from "../../site-shell";
import { NewsListPage } from "../../news-articles";
import { isHomeNewsArchive } from "../../home-news";

export function generateStaticParams() {
  return getSiteContent().archives.map(({ slug }) => ({ slug }));
}

export default async function ArchivePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const content = getSiteContent();
  const section = content.archives.find((item) => item.slug === slug);
  if (!section) notFound();
  if (isHomeNewsArchive(section)) return <NewsListPage content={content} section={section} />;

  return <main className="site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active={section.homeAnchor} />
    <ArchiveDetailContent content={content} section={section} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return publicPageMetadata(await getSiteContent(), `/archive/${encodeURIComponent(slug)}`);
}
