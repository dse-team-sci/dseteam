import { publicPageMetadata } from "../../../public-page-metadata";
import { getSiteContent } from "../../../content";
import { EducationDetailPage } from "../../../section-page";

export function generateStaticParams() {
  const education = getSiteContent().customSections.find(({ id }) => id === "education");
  return education?.subsections.map(({ id }) => ({ id: "education", subsectionId: id })) ?? [];
}

export default async function CustomSubsectionRoute({ params }: {
  params: Promise<{ id: string; subsectionId: string }>;
}) {
  return <EducationDetailPage {...await params} />;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string; subsectionId: string }> }) {
  const { id, subsectionId } = await params;
  return publicPageMetadata(await getSiteContent(), `/custom/${encodeURIComponent(id)}/${encodeURIComponent(subsectionId)}`);
}
