import { sitePath } from "./site-path";
import { imageSettings } from "./image-settings";
import { SiteImage as ResponsiveSiteImage } from "./responsive-site-image";
import type { JournalCover } from "./journal-covers";
import { resolveSiteChromeImage, resolveSiteChromeUrl } from "./site-chrome";

export function JournalCoverCard({ cover }: { cover: JournalCover }) {
  const href = resolveSiteChromeUrl(cover.sourceUrl);
  const image = resolveSiteChromeImage(cover.image);
  const contents = <>
    <div className="journal-cover-image">{image && <ResponsiveSiteImage src={image} settings={imageSettings(cover)} alt={`${cover.title}${cover.imageLabel ?? "期刊封面"}`} loading="lazy" decoding="async" />}</div>
    <span className="journal-cover-name">{cover.title}</span>
  </>;
  return href ? <a href={sitePath(href)} target="_blank" rel="noopener noreferrer" aria-label={`${cover.title}官网（新标签页打开）`}>{contents}</a> : <div>{contents}</div>;
}
