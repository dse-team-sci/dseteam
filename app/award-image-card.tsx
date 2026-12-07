import { sitePath } from "./site-path";
import { imageSettings, imageCaption } from "./image-settings";
import type { GalleryItem } from "./content";
import { MarkdownInline, MarkdownText } from "./markdown";
import { AwardImageLightbox } from "./award-image-lightbox";

export type AwardImage = GalleryItem & { url?: string };

export function selectAwardImages(items: AwardImage[], cover = "", title = "荣誉与获奖") {
  const images = items.filter((item) => item.image.trim());
  return images.length ? images : cover.trim() ? [{ label: `${title}图片`, image: cover, caption: "" }] : [];
}

export function AwardImageCard({ item, title, index }: { item: AwardImage; title: string; index: number }) {
  const caption = imageCaption(item, item.caption);
  const href = item.url && /^(https?:\/\/|\/(?!\/)|#)/i.test(item.url) ? item.url : "";
  return <figure className="awards-image-card">
    <AwardImageLightbox settings={imageSettings(item)} image={item.image} label={item.label || `${title}图片 ${index + 1}`} />
    {(item.label.trim() || caption.trim() || href) && <figcaption>
      {item.label.trim() && <span className="journal-cover-name"><MarkdownInline source={item.label} /></span>}
      {caption.trim() && <MarkdownText source={caption} className="awards-image-caption" />}
      {href && <a href={sitePath(href)} target={/^https?:\/\//i.test(href) ? "_blank" : undefined} rel={/^https?:\/\//i.test(href) ? "noopener noreferrer" : undefined}>查看详情</a>}
    </figcaption>}
  </figure>;
}
