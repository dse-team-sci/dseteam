import { ImageCarousel } from "./image-carousel";
import { AwardImageCard, selectAwardImages, type AwardImage } from "./award-image-card";

export function AwardsImageCarousel({ items, cover = "", title = "荣誉与获奖" }: {
  items: AwardImage[]; cover?: string; title?: string;
}) {
  const entries = selectAwardImages(items, cover, title);
  return <ImageCarousel title={`${title}图片`} label={`${title}图片`} className="awards-image-carousel"
    items={entries.map((item, index) => ({ id: `${index}-${item.image}`, content: <AwardImageCard item={item} title={title} index={index} /> }))} />;
}
