import type { CSSProperties } from "react";

export type ImageCrop = { x: number; y: number; width: number; height: number; sourceWidth: number; sourceHeight: number };
export type ImageSettings = { alt?: string; caption?: string; fit?: "cover" | "contain"; focusX?: number; focusY?: number; crop?: ImageCrop };
export type ImageOwner = { imageSettings?: Record<string, ImageSettings> };

export function isValidImageCrop(value: unknown): value is ImageCrop {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const crop = value as Record<string, unknown>;
  const fields = ["x", "y", "width", "height", "sourceWidth", "sourceHeight"];
  if (Object.keys(crop).length !== fields.length || !fields.every(field => typeof crop[field] === "number" && Number.isFinite(crop[field]))) return false;
  const { x, y, width, height, sourceWidth, sourceHeight } = crop as ImageCrop;
  const epsilon = 1e-9;
  return Number.isSafeInteger(sourceWidth) && sourceWidth > 0 && Number.isSafeInteger(sourceHeight) && sourceHeight > 0
    && x >= 0 && y >= 0 && width > 0 && height > 0 && x <= 1 && y <= 1 && width <= 1 && height <= 1
    && x + width <= 1 + epsilon && y + height <= 1 + epsilon
    && width * sourceWidth >= 1 - epsilon && height * sourceHeight >= 1 - epsilon;
}

export function imageSettings(owner: ImageOwner | null | undefined, field = "image"): ImageSettings | undefined {
  return owner?.imageSettings?.[field];
}

export function imageStyle(settings?: ImageSettings): CSSProperties | undefined {
  if (!settings || (settings.fit === undefined && settings.focusX === undefined && settings.focusY === undefined)) return undefined;
  return { ...(settings.fit ? { objectFit: settings.fit } : {}), ...(settings.focusX !== undefined || settings.focusY !== undefined ? { objectPosition: `${settings.focusX ?? 50}% ${settings.focusY ?? 50}%` } : {}) };
}

export function imageCaption(owner: ImageOwner, fallback: string, field = "image"): string {
  return imageSettings(owner, field)?.caption ?? fallback;
}

export function findImageSettingsError(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const item of value) { const error = findImageSettingsError(item); if (error) return error; }
    return null;
  }
  for (const [key, child] of Object.entries(value)) {
    if (key !== "imageSettings") { const error = findImageSettingsError(child); if (error) return error; continue; }
    if (!child || typeof child !== "object" || Array.isArray(child)) return "图片属性格式不正确";
    for (const [field, entry] of Object.entries(child)) {
      if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(field) || !entry || typeof entry !== "object" || Array.isArray(entry)) return "图片属性格式不正确";
      for (const [name, setting] of Object.entries(entry)) {
        if (name === "alt" || name === "caption") {
          if (typeof setting !== "string" || setting.length > 1000) return "图片替代文本和说明最多 1000 字";
        } else if (name === "fit") {
          if (setting !== "cover" && setting !== "contain") return "图片裁切方式不正确";
        } else if (name === "focusX" || name === "focusY") {
          if (typeof setting !== "number" || !Number.isFinite(setting) || setting < 0 || setting > 100) return "图片焦点必须在 0 到 100 之间";
        } else if (name === "crop") {
          if (!isValidImageCrop(setting)) return "图片裁切区域不正确，请重新框选";
        } else return "图片属性包含未知字段";
      }
    }
  }
  return null;
}

export function matchingImagePaths(content: unknown, source: string, path: Array<string | number> = []): string[] {
  if (!source.trim() || !content || typeof content !== "object") return [];
  return Object.entries(content).flatMap(([key, value]) => key === "imageSettings" ? [] : typeof value === "string"
    ? value.trim() === source.trim() && ["image", "photo", "cover", "thumbnail", "background", "featureImage", "teamLogo", "universityLogo", "schoolLogo", "team", "outcomes", "news", "other"].includes(key) ? [[...path, key].join(".")] : []
    : matchingImagePaths(value, source, [...path, key]));
}
