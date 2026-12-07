import { publicPageMetadata } from "../public-page-metadata";
import { getSiteContent } from "../content";
import { SectionPage } from "../section-page";

export default function TeamPage() {
  return <SectionPage kind="team" />;
}

export async function generateMetadata() {
  return publicPageMetadata(await getSiteContent(), "/team");
}
