import { publicPageMetadata } from "../../../public-page-metadata";
import { notFound } from "next/navigation";
import { getSiteContent } from "../../../content";
import { appearanceStyle } from "../../../appearance";
import { AwardImagesContent } from "../../../award-images-content";
import { SiteFooter, SiteHeader } from "../../../site-shell";

export default async function AwardImagesPage() {
  const content = await getSiteContent();
  const section = content.archives.find((item) => item.slug === "awards");
  if (!section) notFound();
  return <main className="site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active={section.homeAnchor} />
    <AwardImagesContent title={section.title} items={section.gallery} cover={section.cover}
      backHref="/archive/awards" parent={{ title: content.sectionTitles.outcomes, href: "/outcomes" }} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata() {
  return publicPageMetadata(await getSiteContent(), "/archive/awards/images");
}
