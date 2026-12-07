import { sitePath } from "./site-path";
import { imageSettings } from "./image-settings";
import { SiteImage as ResponsiveSiteImage } from "./responsive-site-image";
import type { ReactNode } from "react";
import type { ArchiveItem, SiteContent } from "./content";
import { summarizeEducationBody } from "./education-summary";
import { isHomeNewsArchive, isPublishedArticle, newsArticleHref, newsArticleTitle, selectArchiveNewsArticles, selectArchiveNewsPictures } from "./home-news";
import { HomeNewsCarousel } from "./home-news-carousel";
import { MarkdownInline, MarkdownText } from "./markdown";

export type ArchiveOverviewKind = "outcomes" | "news" | "other";

function hasArchiveContent(item: ArchiveItem) {
  return Boolean(item.summary.trim() || item.description.trim() || item.cover.trim()
    || item.gallery.some((entry) => entry.image.trim() || entry.caption.trim())
    || item.rows.some((row) => row.some((cell) => cell.trim()))
    || item.subsections.some((section) => section.body.trim() || section.image.trim() || section.url.trim()
      || section.items.some((entry) => entry.title.trim() || entry.description.trim() || entry.image.trim() || entry.url.trim()))
    || item.newsArticles.some(isPublishedArticle));
}

export function archiveOverviewSummary(item: ArchiveItem) {
  return summarizeEducationBody(item.summary) || summarizeEducationBody(item.description)
    || (hasArchiveContent(item) ? "查看完整内容。" : "内容待补充。");
}

function ArchiveOverviewLink({ href, onClick, label, className, children }: {
  href: string;
  onClick?: () => void;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return onClick
    ? <button type="button" className={className} aria-label={label} onClick={onClick}>{children}</button>
    : <a href={sitePath(href)} className={className} aria-label={label}>{children}</a>;
}

export function ArchiveOverview({ content, kind, activeSlug, onOpen, onOpenNewsArticle }: {
  content: SiteContent;
  kind: ArchiveOverviewKind;
  activeSlug?: string;
  onOpen?: (slug: string) => void;
  onOpenNewsArticle?: (archiveIndex: number, articleIndex: number) => void;
}) {
  const title = content.sectionTitles[kind];
  const intro = content.sectionIntros[kind];
  const archives = content.archives.flatMap((item, archiveIndex) => item.homeAnchor === kind ? [{ item, archiveIndex }] : []);
  const usesCards = kind === "outcomes" || kind === "news";
  return <section className={`${usesCards ? "people-overview" : "education-page"} archive-overview`} id={kind} aria-label={title}>
    <div className={usesCards ? "people-overview-inner" : "education-inner"}>
      <header className={usesCards ? "people-overview-heading" : "education-heading"}>
        <h1><MarkdownInline source={title} /></h1>
        {intro.trim() && <MarkdownText source={intro} />}
      </header>
      <div className={usesCards ? "research-card-grid" : "education-grid"}>{archives.map(({ item, archiveIndex }) => {
        const itemTitle = item.title.trim() || "未命名分类";
        const href = `/archive/${encodeURIComponent(item.slug)}`;
        const open = onOpen ? () => onOpen(item.slug) : undefined;
        const newsArticles = kind === "news" && isHomeNewsArchive(item)
          ? selectArchiveNewsArticles(item, content.newsRoutes, Boolean(onOpenNewsArticle))
          : null;
        const newsPictures = newsArticles ? selectArchiveNewsPictures(item, archiveIndex, content.newsRoutes, Boolean(onOpenNewsArticle)) : [];
        const body = newsArticles
          ? newsArticles.length > 0
            ? <ul className="home-news-items">{newsArticles.map(({ article, articleIndex }) => {
              const articleOpen = onOpenNewsArticle ? () => onOpenNewsArticle(archiveIndex, articleIndex) : undefined;
              return <li key={article.id}><ArchiveOverviewLink href={newsArticleHref(item, article, content.newsRoutes) ?? ""} onClick={articleOpen} className="home-news-item">
                <span><MarkdownInline source={newsArticleTitle(article)} /></span>
                {article.date && <time dateTime={article.date}>{article.date}</time>}
              </ArchiveOverviewLink></li>;
            })}</ul>
            : <p className="education-empty">尚无已发布的新闻稿。</p>
          : <p className={`education-summary${hasArchiveContent(item) ? "" : " education-empty"}`}>{archiveOverviewSummary(item)}</p>;
        if (usesCards) return <article className={`research-card archive-overview-item${activeSlug === item.slug ? " is-editing" : ""}`} id={`archive-${item.slug}`} key={item.slug} aria-labelledby={`archive-title-${item.slug}`}>
          {newsArticles ? newsPictures.length > 0 && <div className="home-latest-news archive-news-media">
            <HomeNewsCarousel items={newsPictures} label={itemTitle} onArticleClick={onOpenNewsArticle} pauseNewsAutoplay={Boolean(onOpenNewsArticle)} />
          </div> : item.cover.trim() && <ArchiveOverviewLink href={href} onClick={open} className="research-card-image" label={`查看${itemTitle}`}>
            <ResponsiveSiteImage src={item.cover.trim()} settings={imageSettings(item, "cover")} alt={`${itemTitle}封面`} loading="lazy" />
          </ArchiveOverviewLink>}
          <div className="research-card-copy">
            <div className="research-card-heading">
              <h2 id={`archive-title-${item.slug}`}><ArchiveOverviewLink href={href} onClick={open}><MarkdownInline source={itemTitle} /></ArchiveOverviewLink></h2>
              <ArchiveOverviewLink href={href} onClick={open} className="research-card-more" label={`更多${itemTitle}`}>更多 <span aria-hidden="true">›</span></ArchiveOverviewLink>
            </div>
            {body}
          </div>
        </article>;
        return <section className={`education-section archive-overview-item${activeSlug === item.slug ? " is-editing" : ""}`} id={`archive-${item.slug}`} key={item.slug} aria-labelledby={`archive-title-${item.slug}`}>
          <div className="education-section-heading">
            <h2 id={`archive-title-${item.slug}`}><ArchiveOverviewLink href={href} onClick={open}><MarkdownInline source={itemTitle} /></ArchiveOverviewLink></h2>
            <ArchiveOverviewLink href={href} onClick={open} className="education-more" label={`更多${itemTitle}`}>更多 <span aria-hidden="true">›</span></ArchiveOverviewLink>
          </div>
          {body}
        </section>;
      })}</div>
      {!archives.length && <p className="education-empty">内容待补充。</p>}
    </div>
  </section>;
}
