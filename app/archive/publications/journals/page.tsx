import { publicPageMetadata } from "../../../public-page-metadata";
import { notFound } from "next/navigation";
import { getSiteContent } from "../../../content";
import { appearanceStyle } from "../../../appearance";
import { JournalCoversContent } from "../../../journal-covers-content";
import { SiteFooter, SiteHeader } from "../../../site-shell";

export default async function JournalsPage() {
  const content = await getSiteContent();
  const section = content.archives.find((item) => item.slug === "publications");
  if (!section) notFound();
  return <main className="site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active={section.homeAnchor} />
    <JournalCoversContent content={content} section={section} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata() {
  return publicPageMetadata(await getSiteContent(), "/archive/publications/journals");
}
