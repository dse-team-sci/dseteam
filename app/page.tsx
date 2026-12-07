import { publicPageMetadata } from "./public-page-metadata";
import { getSiteContent } from "./content";
import { appearanceStyle } from "./appearance";
import { HomepageContent } from "./home-content";
import { SiteFooter, SiteHeader } from "./site-shell";

export default async function IndexPage() {
  const content = await getSiteContent();
  return <main id="index" className="site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} />
    <HomepageContent content={content} />
    <SiteFooter content={content} />
  </main>;
}

export async function generateMetadata() {
  return publicPageMetadata(await getSiteContent(), "/");
}
