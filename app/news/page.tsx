import { publicPageMetadata } from "../public-page-metadata";
import { getSiteContent } from "../content";
import { SectionPage } from "../section-page";

export default function NewsPage() {
  return <SectionPage kind="news" />;
}

export async function generateMetadata() {
  return publicPageMetadata(await getSiteContent(), "/news");
}
