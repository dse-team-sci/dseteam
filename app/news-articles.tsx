import { sitePath } from "./site-path";
import { imageCaption, imageSettings } from "./image-settings";
import { SiteImage as ResponsiveSiteImage } from "./responsive-site-image";
import { ThumbnailImage } from "./thumbnail-image";
import type { ArchiveItem, NewsArticle, SiteContent } from "./content";
import { compareNewsArticles, isPublishedArticle, newsArticleHref, newsArticleTitle } from "./home-news";
import { newsArticleExcerpt, newsArticlePreviewImage } from "./news-excerpt";
import { NewsPagination } from "./news-pagination";
import { appearanceStyle } from "./appearance";
import { MarkdownInline, MarkdownText } from "./markdown";
import { DetailGallery, DetailLayout, DetailLink, DetailSection, DetailSubsections, DetailTable, hasDetailRows } from "./detail-layout";
import { SiteFooter, SiteHeader } from "./site-shell";

const newsPageSize = 8;

export function NewsListContent({ content, section, onBack, onOpenArticle, includeDrafts = false, page = 1, activeSubsectionId, onEditSubsection }: {
  content: SiteContent;
  section: ArchiveItem;
  onBack?: () => void;
  onOpenArticle?: (id: string) => void;
  includeDrafts?: boolean;
  page?: number;
  activeSubsectionId?: string;
  onEditSubsection?: (id: string) => void;
}) {
  const parentTitle = content.sectionTitles[section.homeAnchor as keyof SiteContent["sectionTitles"]] || section.group;
  const back = { title: parentTitle, href: `/${section.homeAnchor}#archive-${encodeURIComponent(section.slug)}`, onClick: onBack };
  const gallery = section.gallery.filter((item) => item.image.trim() || item.caption.trim());
  const articles = section.newsArticles.filter((article) => includeDrafts || (isPublishedArticle(article) && newsArticleHref(section, article, content.newsRoutes))).sort(compareNewsArticles);
  const pageCount = Math.max(1, Math.ceil(articles.length / newsPageSize));
  const currentPage = Number.isSafeInteger(page) ? Math.max(1, Math.min(pageCount, page)) : 1;
  const shown = includeDrafts ? articles : articles.slice((currentPage - 1) * newsPageSize, currentPage * newsPageSize);
  const pageHref = (position: number) => `/archive/${encodeURIComponent(section.slug)}${position > 1 ? `?page=${position}` : ""}`;
  const hasRows = hasDetailRows(section);

  return <DetailLayout className="news-archive-content" title={section.title} breadcrumbs={[{ title: "首页", href: "/" }, { title: section.title }]} back={back}>
    {section.description.trim() && <MarkdownText source={section.description} />}
    <section className="news-archive-list" aria-label={`${section.title}新闻列表`}>
      {articles.length > 0 ? <div className="detail-news-list">
        {shown.map((article) => {
          const href = newsArticleHref(section, article, content.newsRoutes) ?? "";
          const open = onOpenArticle ? () => onOpenArticle(article.id) : undefined;
          const picture = newsArticlePreviewImage(article);
          const excerpt = newsArticleExcerpt(article);
          return <article className="detail-news-row" key={article.id} data-article-id={article.id}>
            <DetailLink className={`detail-news-thumbnail${picture ? "" : " is-empty"}`} href={href} onClick={open}>{picture
              ? <ThumbnailImage src={picture.src} settings={{ ...picture.settings, fit: "cover" }} alt={newsArticleTitle(article)} loading="lazy" />
              : <span className="detail-news-placeholder"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="1" /><circle cx="11" cy="12" r="2" /><path d="m4 25 8-8 5 5 5-7 6 10" /></svg><span>暂无配图</span></span>}</DetailLink>
            <div className="detail-news-copy">
              <div className="detail-news-meta">{article.pinned && <span className="detail-news-pin">置顶</span>}{article.date && <time dateTime={article.date}>{article.date}</time>}{includeDrafts && !isPublishedArticle(article) && <span className="detail-news-draft">草稿</span>}</div>
              <div className="detail-news-line">
                <h2 title={newsArticleTitle(article)}><DetailLink href={href} onClick={open}><MarkdownInline source={newsArticleTitle(article)} /></DetailLink></h2>
              </div>
              {excerpt && <p className="detail-news-excerpt"><DetailLink className="detail-news-read" href={href} onClick={open}>{excerpt}</DetailLink></p>}
            </div>
          </article>;
        })}
      </div> : <p className="education-empty">尚无已发布的新闻稿。</p>}
      {section.summary.trim() && !articles.length && <MarkdownText source={section.summary} />}
      {!includeDrafts && articles.length > 0 && <nav className="news-list-pagination" aria-label="新闻分页"><span>共 {articles.length} 条 · {currentPage}/{pageCount} 页</span><div>
        {currentPage > 1 ? <a href={sitePath(pageHref(1))}>首页</a> : <span aria-disabled="true">首页</span>}
        {currentPage > 1 ? <a href={sitePath(pageHref(currentPage - 1))}>上页</a> : <span aria-disabled="true">上页</span>}
        {currentPage < pageCount ? <a href={sitePath(pageHref(currentPage + 1))}>下页</a> : <span aria-disabled="true">下页</span>}
        {currentPage < pageCount ? <a href={sitePath(pageHref(pageCount))}>尾页</a> : <span aria-disabled="true">尾页</span>}
      </div></nav>}
    </section>
    {(gallery.length > 0 || hasRows || section.subsections.length > 0) && <DetailSection title="相关资料">
      <DetailGallery items={gallery.map((item) => ({ title: item.label, description: item.caption, image: item.image, url: "", layout: item.layout, layoutMobile: item.layoutMobile, imageSettings: item.imageSettings }))} />
      {hasRows && <DetailTable section={section} />}
      <DetailSubsections sections={section.subsections} activeId={activeSubsectionId} onEdit={onEditSubsection} />
    </DetailSection>}
  </DetailLayout>;
}

export function NewsArticleContent({ section, article, newsRoutes, onBack, onOpenArticle }: {
  section: ArchiveItem;
  article: NewsArticle;
  newsRoutes?: SiteContent["newsRoutes"];
  onBack?: () => void;
  onOpenArticle?: (id: string) => void;
}) {
  const title = newsArticleTitle(article);
  const back = { title: section.title, href: `/archive/${encodeURIComponent(section.slug)}`, onClick: onBack };
  const isPdf = article.attachment.toLowerCase().split("?")[0].endsWith(".pdf");
  const images = article.images.filter((item) => item.image && !article.body.includes(item.image));
  const articles = section.newsArticles.filter((item) => newsArticleHref(section, item, newsRoutes)).sort(compareNewsArticles);
  const articleIndex = articles.findIndex((item) => item.id === article.id);
  const neighbors = [
    { label: "上一篇：", article: articles[articleIndex - 1], rel: "prev" },
    { label: "下一篇：", article: articles[articleIndex + 1], rel: "next" },
  ];

  return <DetailLayout title={title} breadcrumbs={[back, { title }]} back={back}>
    {(article.date || article.source) && <div className="detail-news-meta">{article.date && <time dateTime={article.date}>{article.date}</time>}{article.source && <span>来源：{article.source}</span>}</div>}
    {article.body && <MarkdownText source={article.body} className="news-article-body" />}
    {!article.body && article.attachment.toLowerCase().endsWith(".docx") && <p className="education-empty">此 Word 文档未能生成网页预览，请下载原文件阅读。</p>}
    {isPdf && <p><a href={sitePath(article.attachment)}>查看 PDF 新闻稿</a></p>}
    {images.map((item, index) => <figure className="detail-news-figure" key={index}>
      <ResponsiveSiteImage src={item.image} settings={imageSettings(item)} alt={item.caption || `${title}图片 ${index + 1}`} loading="lazy" />
      {imageCaption(item, item.caption) && <figcaption><MarkdownInline source={imageCaption(item, item.caption)} /></figcaption>}
    </figure>)}
    {(article.attachment || article.externalUrl) && <div className="detail-news-attachments">
      {article.attachment && <p><a href={sitePath(article.attachment)} download={article.attachmentName || true}>下载原文件：{article.attachmentName || "新闻稿"} ↗</a></p>}
      {article.externalUrl && <p><a href={sitePath(article.externalUrl)} target="_blank" rel="noopener noreferrer">查看论文或相关链接 ↗</a></p>}
    </div>}
    {!article.body && !images.length && !article.attachment && !article.externalUrl && <p className="education-empty">内容待补充。</p>}
    {articleIndex >= 0 && <nav className="news-article-navigation" aria-label="相邻新闻">
      {neighbors.map(({ label, article: neighbor, rel }) => <div className="news-article-navigation-row" key={rel}>
        <span className="news-article-navigation-label">{label}</span>
        {neighbor ? onOpenArticle
          ? <button type="button" onClick={() => onOpenArticle(neighbor.id)}><MarkdownInline source={newsArticleTitle(neighbor)} /></button>
          : <a href={sitePath(newsArticleHref(section, neighbor, newsRoutes))} rel={rel}><MarkdownInline source={newsArticleTitle(neighbor)} /></a>
          : <span className="news-article-navigation-empty">没有了</span>}
      </div>)}
    </nav>}
  </DetailLayout>;
}

export function NewsListPage({ content, section }: { content: SiteContent; section: ArchiveItem }) {
  const publishedCount = section.newsArticles.filter(article => newsArticleHref(section, article, content.newsRoutes)).length;
  const pageCount = Math.max(1, Math.ceil(publishedCount / newsPageSize));
  const pages = Array.from({ length: pageCount }, (_, index) =>
    <NewsListContent key={index} content={content} section={section} page={index + 1} />,
  );
  return <main className="archive-page news-list-page site-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active={section.homeAnchor} />
    <NewsPagination pages={pages} />
    <SiteFooter content={content} />
  </main>;
}
