import { publicPageMetadata } from "../../public-page-metadata";
import { getSiteContent } from "../../content";
import { CustomPage } from "../../section-page";

export function generateStaticParams() {
  return getSiteContent().customSections.map(({ id }) => ({ id }));
}

export default async function CustomSectionRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomPage id={id} />;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return publicPageMetadata(await getSiteContent(), `/custom/${encodeURIComponent(id)}`);
}
