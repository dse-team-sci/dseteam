import { AwardImageCard, selectAwardImages, type AwardImage } from "./award-image-card";
import { DetailLayout } from "./detail-layout";

export function AwardImagesContent({ title, items, cover = "", backHref, parent }: {
  title: string; items: AwardImage[]; cover?: string; backHref: string; parent: { title: string; href: string };
}) {
  const images = selectAwardImages(items, cover, title);
  const imageTitle = `${title}图片`;
  return <DetailLayout title={imageTitle} breadcrumbs={[
    parent, { title, href: backHref }, { title: imageTitle },
  ]} back={{ title, href: backHref }}>
    {images.length > 0 ? <ul className="journal-cover-grid awards-image-gallery">
      {images.map((item, index) => <li className="journal-cover-item" key={`${index}-${item.image}`}>
        <AwardImageCard item={item} title={title} index={index} />
      </li>)}
    </ul> : <p className="education-empty">图片资料待补充。</p>}
  </DetailLayout>;
}
