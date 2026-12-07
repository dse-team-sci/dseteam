/* eslint-disable @next/next/no-html-link-for-pages -- Public links load the target page together with its styles. */
import { sitePath } from "./site-path";
import type { SiteContent } from "./content";
import { DetailGallery, DetailLayout, DetailRelated, DetailSection, DetailSubsections } from "./detail-layout";
import { MarkdownInline, MarkdownText } from "./markdown";
import { imageSettings } from "./image-settings";
import { ResponsiveSiteImage, SiteImage } from "./responsive-site-image";

export function ResearchDetailContent({ content, direction, onBack, onOpen, onPublications, activeSubsectionId, onEditSubsection }: {
  content: SiteContent;
  direction: SiteContent["directions"][number];
  onBack?: () => void;
  onOpen?: (slug: string) => void;
  onPublications?: () => void;
  activeSubsectionId?: string;
  onEditSubsection?: (id: string) => void;
}) {
  const mainImage = direction.image.trim();
  const seenImages = new Set(mainImage ? [mainImage] : []);
  const topics = direction.topics.map((topic) => {
    const source = topic.image.trim();
    const image = source && !seenImages.has(source) ? source : "";
    if (image) seenImages.add(image);
    return { ...topic, image };
  }).filter((topic) => topic.title.trim() || topic.detail.trim() || topic.image);
  const presetLabels = new Set(["代表论文", "关键方法图", "研究结果", "新图片"]);
  const papers = direction.papers.filter((paper) => paper.description.trim() || paper.image.trim() || paper.url.trim()
    || (paper.title.trim() && !presetLabels.has(paper.title.trim())));
  const hasCopy = Boolean(direction.summary.trim() || content.pageText.researchNote.trim() || direction.equation.trim());
  const hasIntroduction = hasCopy || Boolean(mainImage);
  const hasTopics = topics.length > 0 || content.pageText.focusIntro.trim();
  const hasPapers = papers.length > 0 || content.pageText.papersIntro.trim();
  const backHref = `/research#research-${encodeURIComponent(direction.slug)}`;
  const directionIndex = content.directions.findIndex((item) => item.slug === direction.slug);
  const title = directionIndex >= 0 ? `${directionIndex + 1}. ${direction.title}` : direction.title;

  return <DetailLayout
    title={title}
    className="research-detail-content"
    breadcrumbs={[
      { title: content.sectionTitles.research, href: backHref, onClick: onBack },
      { title: direction.title },
    ]}
    back={{ title: content.sectionTitles.research, href: backHref, onClick: onBack }}
  >
    {hasIntroduction && <div className={`detail-introduction research-introduction${mainImage ? " has-image" : ""}${hasCopy ? " has-copy" : ""}`}>
      {hasCopy && <div className="research-intro-copy">
        {direction.summary.trim() && <MarkdownText source={direction.summary} />}
        {content.pageText.researchNote.trim() && <MarkdownText source={content.pageText.researchNote} className="detail-note" />}
        {direction.equation.trim() && <MarkdownText source={direction.equation} className="detail-equation" />}
      </div>}
      {mainImage && <figure className="research-intro-media">
        <ResponsiveSiteImage className="detail-image" src={mainImage} settings={imageSettings(direction)} alt={`${direction.title}概念插图`} sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1184px) 50vw, 570px" />
      </figure>}
    </div>}

    {hasTopics && <DetailSection id="research-topics" title={content.pageText.focusTitle} intro={content.pageText.focusIntro}>
      {topics.length > 0 && <div className="detail-topics">
        {topics.map((topic, index) => <article className="detail-topic" key={index}>
          {topic.title.trim() && <h3><MarkdownInline source={topic.title} /></h3>}
          {topic.detail.trim() && <MarkdownText source={topic.detail} />}
          {topic.image.trim() && <SiteImage className="detail-image" src={topic.image} settings={imageSettings(topic)} alt={topic.title} loading="lazy" />}
        </article>)}
      </div>}
    </DetailSection>}

    {hasPapers && <DetailSection id="research-papers" title={content.pageText.papersTitle} intro={content.pageText.papersIntro}>
      <DetailGallery items={papers} kind="paper" />
    </DetailSection>}

    <DetailSubsections sections={direction.subsections} activeId={activeSubsectionId} onEdit={onEditSubsection} />

    {!hasIntroduction && !hasTopics && !hasPapers && !direction.subsections.length && <p className="education-empty">内容待补充。</p>}

    <div className="detail-links">
      {onPublications
        ? <button type="button" onClick={onPublications}>查看团队论文与著作目录 <span aria-hidden="true">›</span></button>
        : <a href={sitePath("/archive/publications")}>查看团队论文与著作目录 <span aria-hidden="true">›</span></a>}
    </div>

    <DetailRelated title={content.pageText.relatedTitle} links={content.directions.filter((item) => item.slug !== direction.slug).map((item) => ({
      title: item.title,
      href: `/research/${encodeURIComponent(item.slug)}`,
      onClick: onOpen ? () => onOpen(item.slug) : undefined,
    }))} />
  </DetailLayout>;
}
