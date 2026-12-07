import { publicPageMetadata } from "../public-page-metadata";
import { getSiteContent } from "../content";
import { SectionPage } from "../section-page";

export default function ResearchPage() {
  return <SectionPage kind="research" />;
}

export async function generateMetadata() {
  return publicPageMetadata(await getSiteContent(), "/research");
}
