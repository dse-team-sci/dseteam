import { publicPageMetadata } from "../../../../public-page-metadata";
import { notFound } from "next/navigation";
import { getSiteContent } from "../../../../content";
import { appearanceStyle } from "../../../../appearance";
import { AwardImagesContent } from "../../../../award-images-content";
import { SiteFooter, SiteHeader } from "../../../../site-shell";

export default async function StudentAwardImagesPage() {
  const content = await getSiteContent();
  const section = content.customSections.find((item) => item.id === "education");
  const item = section?.subsections.find((item) => item.id === "education-student-awards");
  if (!section || !item) notFound();
  return <main className="site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active="custom-education" />
    <AwardImagesContent title={item.title} items={item.items.map((entry) => ({ label: entry.title, caption: entry.description, image: entry.image, url: entry.url }))}
      backHref="/custom/education/education-student-awards" parent={{ title: section.title, href: "/custom/education" }} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata() {
  return publicPageMetadata(await getSiteContent(), "/custom/education/education-student-awards/images");
}
