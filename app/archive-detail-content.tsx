import type { ArchiveItem, SiteContent } from "./content";
import { MarkdownText } from "./markdown";
import { DetailGallery, DetailLayout, DetailRelated, DetailSection, DetailSubsections, DetailTable, hasDetailRows } from "./detail-layout";
import { JournalCoverCarousel } from "./journal-cover-carousel";
import { AwardsImageCarousel } from "./awards-image-carousel";
import { PatentsImageCarousel } from "./patents-image-carousel";
import { publicationIntroduction, selectJournalCovers } from "./journal-covers";

export function ArchiveDetailContent({ content, section, onBack, onOpen, activeSubsectionId, onEditSubsection }: {
  content: SiteContent; section: ArchiveItem; onBack?: () => void; onOpen?: (slug: string) => void;
  activeSubsectionId?: string; onEditSubsection?: (id: string) => void;
}) {
  const parentTitle = content.sectionTitles[section.homeAnchor as keyof SiteContent["sectionTitles"]] || section.group;
  const backHref = `/${section.homeAnchor}#archive-${encodeURIComponent(section.slug)}`;
  // Labels alone are the editor's empty image slots, not published materials.
  const gallery = section.gallery.filter((item) => item.image.trim() || item.caption.trim());
  const hasRows = hasDetailRows(section);
  const intro = section.description.trim() ? section.description : section.summary;
  const journalCovers = selectJournalCovers(section, content);
  const introduction = section.slug === "publications" && section.publicationIntro !== undefined
    ? section.publicationIntro : journalCovers.length > 0 ? publicationIntroduction(section) : intro;
  const isAwards = section.slug === "awards";
  const isPatents = section.slug === "patents";
  const [awardsIntroduction, ...awardsParagraphs] = isAwards ? introduction.split(/\n\s*\n/) : [];
  const patentIntroductionEnd = isPatents ? introduction.search(/\n\s*\n/) : -1;
  const patentIntroduction = patentIntroductionEnd < 0 ? introduction : introduction.slice(0, patentIntroductionEnd);
  const patentDescription = patentIntroductionEnd < 0 ? "" : introduction.slice(patentIntroductionEnd);
  const detailGallery = isAwards || isPatents ? gallery.filter((item) => !item.image.trim()) : gallery;
  const hasGallery = detailGallery.length > 0 || content.pageText.galleryIntro.trim();
  const hasTable = hasRows || content.pageText.tableIntro.trim();
  const hasContent = introduction.trim() || (isAwards && section.cover.trim()) || ((isAwards || isPatents) && gallery.some((item) => item.image.trim())) || journalCovers.length || hasGallery || hasTable || section.subsections.length;
  const isOutcome = section.homeAnchor === "outcomes";
  const relatedArchives = content.archives.filter((item) => item.slug !== section.slug && (!isOutcome || item.homeAnchor === "outcomes"));
  return <DetailLayout title={section.title} breadcrumbs={[
    { title: parentTitle, href: backHref, onClick: onBack }, { title: section.title },
  ]} back={{ title: parentTitle, href: backHref, onClick: onBack }}>
    {isAwards ? <>
      {awardsIntroduction?.trim() && <MarkdownText source={awardsIntroduction} className="detail-introduction" />}
      <AwardsImageCarousel items={gallery} cover={section.cover} />
      {awardsParagraphs.length > 0 && <MarkdownText source={awardsParagraphs.join("\n\n")} className="awards-description" />}
    </> : isPatents ? <>
      {patentIntroduction.trim() && <MarkdownText source={patentIntroduction} className="detail-introduction" />}
      <PatentsImageCarousel items={gallery} />
      {patentDescription.trim() && <MarkdownText source={patentDescription} className="patents-description" />}
    </> : introduction.trim() && <MarkdownText source={introduction} className={`detail-introduction${section.slug === "projects" ? " project-description" : ""}`} />}
    {journalCovers.length > 0 && <JournalCoverCarousel covers={journalCovers} content={content} />}
    {hasGallery && <DetailSection title={content.pageText.galleryTitle} intro={content.pageText.galleryIntro}>
      <DetailGallery items={detailGallery.map((item) => ({ title: item.label, description: item.caption, image: item.image, url: "", layout: item.layout, layoutMobile: item.layoutMobile, imageSettings: item.imageSettings }))} />
    </DetailSection>}
    {hasTable && <DetailSection title={content.pageText.tableTitle} intro={content.pageText.tableIntro}><DetailTable section={section} /></DetailSection>}
    <DetailSubsections sections={section.subsections} activeId={activeSubsectionId} onEdit={onEditSubsection} />
    {!hasContent && <p className="education-empty">内容待补充。</p>}
    <DetailRelated title={isOutcome ? "其他研究成果" : content.pageText.moreTitle} links={relatedArchives.map((item) => ({
      title: item.title, href: `/archive/${encodeURIComponent(item.slug)}`, onClick: onOpen ? () => onOpen(item.slug) : undefined,
    }))} />
  </DetailLayout>;
}
