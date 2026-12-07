import { publicPageMetadata } from "../public-page-metadata";
import { getSiteContent } from "../content";
import { SectionPage } from "../section-page";

export default function OutcomesPage() {
  return <SectionPage kind="outcomes" />;
}

export async function generateMetadata() {
  return publicPageMetadata(await getSiteContent(), "/outcomes");
}
