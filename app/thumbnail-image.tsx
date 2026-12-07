"use client";

import { useLayoutEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { isValidImageCrop, type ImageCrop, type ImageSettings } from "./image-settings";
import { SiteImage } from "./responsive-site-image";
import { thumbnailCropGeometry } from "./thumbnail-crop";

type ThumbnailProps = ImgHTMLAttributes<HTMLImageElement> & { settings?: ImageSettings };

export function ThumbnailImage(props: ThumbnailProps) {
  const crop = props.settings?.crop;
  return isValidImageCrop(crop) ? <CroppedThumbnail {...props} crop={crop} /> : <SiteImage {...props} />;
}

function CroppedThumbnail({ crop, settings, style, ...props }: ThumbnailProps & { crop: ImageCrop }) {
  const frameRef = useRef<HTMLSpanElement>(null);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = frameRef.current;
    if (!element) return;
    const measure = (width: number, height: number) => setFrame(previous => previous.width === width && previous.height === height ? previous : { width, height });
    const measureCurrent = () => {
      const current = window.getComputedStyle(element);
      measure(Number.parseFloat(current.width) || 0, Number.parseFloat(current.height) || 0);
    };
    measureCurrent();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(entries => {
        const size = entries[0]?.contentRect;
        if (size) measure(size.width, size.height);
      });
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measureCurrent);
    return () => window.removeEventListener("resize", measureCurrent);
  }, []);
  const geometry = thumbnailCropGeometry(crop, frame.width, frame.height);
  return <span className="thumbnail-crop" data-thumbnail-crop="true" style={{ display: "block", width: "100%", height: "100%", position: "relative", overflow: "hidden" }} ref={frameRef}>
    <SiteImage {...props} alt={settings?.alt ?? props.alt} title={settings?.caption ?? props.title} style={{ ...style, ...geometry, position: "absolute", maxWidth: "none", maxHeight: "none", margin: 0, objectFit: "fill", objectPosition: "0 0", transform: "none", visibility: geometry ? "visible" : "hidden" }} />
  </span>;
}
