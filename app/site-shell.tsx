/* eslint-disable @next/next/no-html-link-for-pages -- Public navigation loads each page and its styles together instead of mixing document and client transitions. */
import { sitePath } from "./site-path";
import type { SiteContent } from "./content";
import { BrandLogos } from "./brand-logos";
import { MarkdownInline, MarkdownText } from "./markdown";
import { getSiteChrome, resolveSiteChromeUrl } from "./site-chrome";
import { ResponsiveSiteHeader } from "./mobile-site-header";

export function SiteHeader({ content, active = "home" }: { content: SiteContent; active?: string }) {
  const chrome = getSiteChrome(content);
  const education = content.customSections.find((section) => section.id === "education");
  const links = [
    ["home", "/", chrome.homeLabel],
    ["team", "/team", content.sectionTitles.team],
    ["research", "/research", content.sectionTitles.research],
    ["outcomes", "/outcomes", content.sectionTitles.outcomes],
    ...(education ? [["custom-education", "/custom/education", education.title] as const] : []),
    ["news", "/news", content.sectionTitles.news],
    ...content.customSections.filter((section) => section.id !== "education").map((section) => [`custom-${section.id}`, `/custom/${section.id}`, section.title] as const),
    ["contact", "/contact", content.sectionTitles.contact],
  ] as const;
  const currentLabel = active === "search" ? "站内搜索" : active === "other" ? content.sectionTitles.other : links.find(([key]) => key === active)?.[2] ?? chrome.homeLabel;
  return <><a className="site-skip-link" href="#site-main-content">跳到正文</a><ResponsiveSiteHeader
    brand={<div className="brand"><BrandLogos content={content} /><a className="brand-copy" href={sitePath("/")}><strong><MarkdownInline source={content.siteName} /></strong>{chrome.teamEnglishName.trim() && <span className="brand-english" lang="en">{chrome.teamEnglishName}</span>}</a></div>}
    currentLabel={<MarkdownInline source={currentLabel} />}
    universityUrl={resolveSiteChromeUrl(chrome.universityUrl)}
    navigation={<nav id="site-primary-navigation" className="main-nav container" aria-label="主导航">
      {links.map(([key, href, label]) => <a href={sitePath(href)} aria-current={active === key ? "page" : undefined} key={key}><MarkdownInline source={label} /></a>)}
    </nav>}
  /><div id="site-main-content" className="site-content-start" tabIndex={-1} aria-label="正文" /></>;
}

export function SiteFooter({ content }: { content?: SiteContent } = {}) {
  const chrome = getSiteChrome(content);
  return <footer className="site-footer"><div className="site-footer-inner">
    {chrome.footerCopyright && <p className="site-footer-copyright"><MarkdownInline source={chrome.footerCopyright} /></p>}
    {chrome.footerAddress && <p className="site-footer-address"><MarkdownInline source={chrome.footerAddress} /></p>}
  </div></footer>;
}

export function SectionTitle({ number, title, english, intro, level = 2 }: { number: string; title: string; english: string; intro?: string; level?: 1 | 2 }) {
  return <div className="section-heading">
    <div className="section-heading-line"><span>{number}</span>{level === 1 ? <h1><MarkdownInline source={title} /></h1> : <h2><MarkdownInline source={title} /></h2>}<small>{english}</small></div>
    {intro && <MarkdownText source={intro} className="section-intro-markdown" />}
  </div>;
}

export function ImageSlot({ label, className = "", src = "" }: { label: string; className?: string; src?: string }) {
  return <div className={`media-slot ${className}`} aria-label={label}>{src && <img src={sitePath(src)} alt={label} />}</div>;
}

export function ContactSection({ content }: { content: SiteContent }) {
  return <section className="site-section contact-section" id="contact"><div className="container">
    <SectionTitle number={String(6 + content.customSections.length).padStart(2, "0")} title={content.sectionTitles.contact} english="CONTACT" intro={content.sectionIntros.contact} />
    <div className="contact-layout">
      {content.contact && <MarkdownText source={content.contact} className="contact-overview" />}
      <dl className="contact-details">
        {content.contactDetails.person && <div><dt>联系人</dt><dd><MarkdownInline source={content.contactDetails.person} /></dd></div>}
        {content.contactDetails.role && <div><dt>职务</dt><dd><MarkdownInline source={content.contactDetails.role} /></dd></div>}
        {content.contactDetails.email && <div><dt>电子邮箱</dt><dd><MarkdownInline source={content.contactDetails.email} /></dd></div>}
        {content.contactDetails.phone && <div><dt>联系电话</dt><dd><MarkdownInline source={content.contactDetails.phone} /></dd></div>}
        {content.contactDetails.address && <div><dt>联系地址</dt><dd><MarkdownInline source={content.contactDetails.address} /></dd></div>}
        {content.contactDetails.extra && <div className="contact-extra"><dt>其他信息</dt><dd><MarkdownText source={content.contactDetails.extra} /></dd></div>}
      </dl>
    </div>
  </div></section>;
}
