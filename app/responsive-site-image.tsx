/* eslint-disable @next/next/no-img-element -- Static derivatives retain the original content URL as the lookup key. */
import { sitePath } from "./site-path";
import type { ImgHTMLAttributes } from "react";
import { imageStyle, type ImageSettings } from "./image-settings";

const researchImages = new Set([
  "/research-fluid.png", "/research-lorenz.png",
  "/research-flow-matching.png", "/research-textile-compute.png",
]);
const logoImages = new Set(["/brand/xpu-emblem.png", "/brand/school-of-science-logo.png"]);

export function ResponsiveSiteImage({ src, sizes, settings, ...original }: ImgHTMLAttributes<HTMLImageElement> & { settings?: ImageSettings }) {
  const props = settings ? { ...original, alt: settings.alt ?? original.alt, title: settings.caption ?? original.title, style: { ...original.style, ...imageStyle(settings) } } : original;
  if (typeof src !== "string" || (!researchImages.has(src) && !logoImages.has(src))) {
    return <img {...props} src={typeof src === "string" ? sitePath(src) : src} sizes={sizes} />;
  }
  const logo = logoImages.has(src);
  const stem = src.slice(src.lastIndexOf("/") + 1).replace(/\.png$/, "");
  const widths = logo ? [96, 192, 256] : [480, 960, 1440];
  const source = (width: number) => sitePath(`/optimized/${stem}-${width}.webp`);
  return <img {...props} src={source(logo ? 192 : 960)}
    srcSet={widths.map(width => `${source(width)} ${width}w`).join(", ")}
    sizes={sizes ?? (logo ? "(max-width: 760px) 42px, 64px" : "(max-width: 760px) calc(100vw - 36px), 620px")} />;
}

// 普通图片保留原始地址；只有原先使用响应式图片的页面才选择静态衍生图。
export function SiteImage({ settings, src, ...props }: ImgHTMLAttributes<HTMLImageElement> & { settings?: ImageSettings }) {
  return <img {...props} src={typeof src === "string" ? sitePath(src) : src} alt={settings?.alt ?? props.alt} title={settings?.caption ?? props.title} style={settings ? { ...props.style, ...imageStyle(settings) } : props.style} />;
}
