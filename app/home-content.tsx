import { sitePath } from "./site-path";
import { imageSettings } from "./image-settings";
import type { SiteContent } from "./content";
import { heroBackgroundStyle } from "./hero-background";
import { selectHomeNews, selectHomeNewsPictures } from "./home-news";
import { HomeNewsCarousel } from "./home-news-carousel";
import { MarkdownInline, MarkdownText } from "./markdown";
import { ContactContent } from "./contact-content";
import { getSiteChrome } from "./site-chrome";

export function HomepageContent({ content, contactId = "contact", onNewsClick, onArticleClick, onContactClick, pauseNewsAutoplay = false }: {
  content: SiteContent;
  contactId?: string;
  onNewsClick?: () => void;
  onArticleClick?: (archiveIndex: number, articleIndex: number) => void;
  onContactClick?: () => void;
  pauseNewsAutoplay?: boolean;
}) {
  const news = selectHomeNews(content.archives, content.newsRoutes, Boolean(onArticleClick));
  const pictures = selectHomeNewsPictures(news);
  const chrome = getSiteChrome(content);
  return <div className="home-surface">
    <section className="home-overview" style={heroBackgroundStyle(content.hero.background, content.hero.backgroundVisibility, imageSettings(content.hero, "background"))} aria-label={`${chrome.homeIntroductionTitle}与${chrome.homeNewsTitle}`}>
      <div className="home-overview-inner">
        <section className="home-introduction" aria-label={chrome.homeIntroductionTitle}>
          <div className="home-column-heading"><h1><MarkdownInline source={chrome.homeIntroductionTitle} /></h1></div>
          <MarkdownText source={content.hero.detail} className="home-introduction-body" />
        </section>
        <section className="home-latest-news" aria-label={chrome.homeNewsTitle}>
          <div className="home-column-heading">
            <h2><MarkdownInline source={chrome.homeNewsTitle} /></h2>
            {onNewsClick
              ? <button type="button" className="home-news-more" onClick={onNewsClick}>更多 <span aria-hidden="true">›</span></button>
              : <a className="home-news-more" href={sitePath("/news")} aria-label="更多团队动态">更多 <span aria-hidden="true">›</span></a>}
          </div>
          <HomeNewsCarousel items={pictures} label={chrome.homeNewsTitle} onArticleClick={onArticleClick} pauseNewsAutoplay={pauseNewsAutoplay} />
          {news.length ? <ul className="home-news-items">{news.map((item) => <li key={`${item.archiveIndex}:${item.articleIndex}`}>
            {onArticleClick
              ? <button type="button" className="home-news-item" title={item.title} onClick={() => onArticleClick(item.archiveIndex, item.articleIndex)}><span><MarkdownInline source={item.title} /></span>{item.date && <time dateTime={item.date}>{item.date}</time>}</button>
              : <a className="home-news-item" href={sitePath(item.href)} title={item.title}><span><MarkdownInline source={item.title} /></span>{item.date && <time dateTime={item.date}>{item.date}</time>}</a>}
          </li>)}</ul> : <p className="home-news-empty">暂无已发布动态。</p>}
        </section>
      </div>
    </section>
    <ContactContent content={content} variant="compact" id={contactId} onContactClick={onContactClick} />
  </div>;
}

export function ContactBlock({ content, id = "contact" }: { content: SiteContent; id?: string }) {
  return <ContactContent content={content} variant="compact" id={id} />;
}
