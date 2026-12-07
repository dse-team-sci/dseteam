import { sitePath } from "./site-path";
import { imageSettings } from "./image-settings";
import { SiteImage as ResponsiveSiteImage } from "./responsive-site-image";
import type { ReactNode } from "react";
import type { CustomSection, PaperItem, SubsectionItem } from "./content";
import { MarkdownInline, MarkdownText } from "./markdown";
import { summarizeEducationIntro } from "./education-summary";
import { StudentAwards } from "./student-awards";
import { AwardsImageCarousel } from "./awards-image-carousel";
import { DetailLayout, DetailRelated } from "./detail-layout";

function detailLink(url: string) {
  return /^(https?:\/\/|\/(?!\/)|#)/i.test(url) ? url : "";
}

function visibleItems(items: PaperItem[]) {
  return items.filter((item) => item.title.trim() || item.description.trim() || item.image || detailLink(item.url));
}

function isEmpty(item: SubsectionItem, includeCover = true) {
  return !item.body.trim() && !(includeCover && item.image) && !detailLink(item.url) && !visibleItems(item.items).length;
}

function EducationLink({ href, onClick, className, label, children }: {
  href: string;
  onClick?: () => void;
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  return onClick
    ? <button type="button" className={className} aria-label={label} onClick={onClick}>{children}</button>
    : <a href={sitePath(href)} className={className} aria-label={label}>{children}</a>;
}

function EducationGallery({ items }: { items: PaperItem[] }) {
  const entries = visibleItems(items);
  if (!entries.length) return null;
  return <div className="education-gallery">
    {entries.map((item, index) => {
      const href = detailLink(item.url);
      return <figure className="education-gallery-item" key={index}>
        {item.image && <ResponsiveSiteImage src={item.image} settings={imageSettings(item)} alt={item.title} loading="lazy" />}
        {(item.title || item.description || href) && <figcaption>
          {item.title && <h3><MarkdownInline source={item.title} /></h3>}
          {item.description && <MarkdownText source={item.description} />}
          {href && <a href={sitePath(href)} target={/^https?:\/\//i.test(href) ? "_blank" : undefined} rel={/^https?:\/\//i.test(href) ? "noopener noreferrer" : undefined}>查看详情</a>}
        </figcaption>}
      </figure>;
    })}
  </div>;
}

export function EducationContent({ section, activeId, onEdit, onOpen }: {
  section: CustomSection;
  activeId?: string;
  onEdit?: (id: string) => void;
  onOpen?: (id: string) => void;
}) {
  return <section className="education-page people-overview" aria-label={section.title}>
    <div className="people-overview-inner">
      <header className="people-overview-heading">
        <h1><MarkdownInline source={section.title} /></h1>
        {section.intro.trim() && <MarkdownText source={section.intro} />}
      </header>
      {(section.body.trim() || section.image || visibleItems(section.items).length > 0) && <div className="education-overview">
        {section.body.trim() && <MarkdownText source={section.body} />}
        {section.image && <ResponsiveSiteImage className="education-image" src={section.image} settings={imageSettings(section)} alt={section.title} loading="lazy" />}
        <EducationGallery items={section.items} />
      </div>}
      <div className="research-card-grid">{section.subsections.map((item) => {
        const title = item.title || "未命名分类";
        const href = `/custom/education/${encodeURIComponent(item.id)}`;
        const open = onOpen ? () => onOpen(item.id) : undefined;
        const summary = summarizeEducationIntro(item.body) || (isEmpty(item) ? "内容待补充。" : "查看完整内容。");
        return <section className={`education-section research-card${activeId === item.id ? " is-editing" : ""}`} id={`subsection-${item.id}`} key={item.id} aria-labelledby={`education-title-${item.id}`}>
          {item.image.trim() && <EducationLink href={href} onClick={open} className="research-card-image" label={`查看${title}`}>
            <ResponsiveSiteImage src={item.image} settings={imageSettings(item)} alt={`${title}封面`} loading="lazy" />
          </EducationLink>}
          <div className="research-card-copy">
            <div className="research-card-heading">
              <h2 id={`education-title-${item.id}`}><EducationLink href={href} onClick={open}><MarkdownInline source={title} /></EducationLink></h2>
              <EducationLink href={href} onClick={open} className="research-card-more" label={`更多${title}`}>更多 <span aria-hidden="true">›</span></EducationLink>
            </div>
            <p className={`education-summary${isEmpty(item) ? " education-empty" : ""}`}>{summary}</p>
            {onEdit && <button type="button" className="education-edit" onClick={() => onEdit(item.id)}>编辑此分区</button>}
          </div>
        </section>;
      })}</div>
      {!section.subsections.length && <p className="education-empty">内容待补充。</p>}
    </div>
  </section>;
}

export function EducationDetail({ section, item, onBack, onEdit, onOpen }: {
  section: CustomSection;
  item: SubsectionItem;
  onBack?: () => void;
  onEdit?: (id: string) => void;
  onOpen?: (id: string) => void;
}) {
  const title = item.title || "未命名分类";
  const backHref = `/custom/education#subsection-${encodeURIComponent(item.id)}`;
  const href = detailLink(item.url);
  const isStudentAwards = item.id === "education-student-awards";
  const gallery = isStudentAwards ? item.items.filter((entry) => !entry.image.trim()) : item.items;
  return <DetailLayout title={title} breadcrumbs={[
    { title: section.title, href: backHref, onClick: onBack }, { title },
  ]} back={{ title: section.title, href: backHref, onClick: onBack }}>
    <div className="education-detail-content" id={`subsection-${item.id}`}>
      {isStudentAwards ? <StudentAwards source={item.body} beforeGroups={<AwardsImageCarousel title="学生获奖"
        items={item.items.map((entry) => ({ label: entry.title, caption: entry.description, image: entry.image, url: entry.url, imageSettings: entry.imageSettings }))} />} />
        : item.body.trim() && <MarkdownText source={item.body} />}
      <EducationGallery items={gallery} />
      {href && <a className="education-detail-link" href={sitePath(href)} target={/^https?:\/\//i.test(href) ? "_blank" : undefined} rel={/^https?:\/\//i.test(href) ? "noopener noreferrer" : undefined}>相关链接</a>}
      {isEmpty(item, false) && <p className="education-empty">内容待补充。</p>}
      {onEdit && <button type="button" className="education-edit" onClick={() => onEdit(item.id)}>编辑此分区</button>}
    </div>
    <DetailRelated title="其他人才培养" links={section.subsections.filter((other) => other.id !== item.id).map((other) => ({
      title: other.title || "未命名分类",
      href: `/custom/education/${encodeURIComponent(other.id)}`,
      onClick: onOpen ? () => onOpen(other.id) : undefined,
    }))} />
  </DetailLayout>;
}
