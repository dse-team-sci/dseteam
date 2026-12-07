import type { GalleryItem } from "./content";
import { AwardImageCard } from "./award-image-card";
import { ImageCarousel } from "./image-carousel";

export function PatentsImageCarousel({ items }: { items: GalleryItem[] }) {
  const images = items.filter((item) => item.image.trim());
  return <ImageCarousel title="专利证书" label="专利证书" className="patents-image-carousel"
    items={images.map((item, index) => ({ id: `${index}-${item.image}`, content: <AwardImageCard item={item} title="专利证书" index={index} /> }))} />;
}
