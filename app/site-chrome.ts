import type { ImageOwner } from "./image-settings";

export type SiteChrome = ImageOwner & {
  homeLabel?: string;
  homeIntroductionTitle?: string;
  homeNewsTitle?: string;
  footerCopyright?: string;
  footerAddress?: string;
  teamLogo?: string;
  teamEnglishName?: string;
  universityLogo?: string;
  universityName?: string;
  universityUrl?: string;
  schoolLogo?: string;
  schoolName?: string;
  schoolUrl?: string;
  journalsTitle?: string;
  journalsIntro?: string;
};

// Defaults are resolved for rendering without adding fields to stored content.
export const defaultSiteChrome: Required<Omit<SiteChrome, "imageSettings">> & ImageOwner = {
  homeLabel: "首页",
  homeIntroductionTitle: "课题组简介",
  homeNewsTitle: "最新动态",
  footerCopyright: "© 西安工程大学 · 数据驱动的科学工程建模与计算团队 版权所有",
  footerAddress: "地址：陕西省西安市临潼区陕鼓大道58号",
  teamLogo: "/brand/team-computational-crystal.svg",
  teamEnglishName: "Data-Driven Modeling and Computation for Science and Engineering Research Group",
  universityLogo: "/brand/xpu-emblem.png",
  universityName: "西安工程大学",
  universityUrl: "https://www.xpu.edu.cn",
  schoolLogo: "/brand/school-of-science-logo.png",
  schoolName: "理学院",
  schoolUrl: "https://math.xpu.edu.cn",
  journalsTitle: "发表期刊",
  journalsIntro: "展示团队论文发表的{count}种期刊，点击封面可访问期刊网站。",
};

export function getSiteChrome(content?: { siteChrome?: SiteChrome }): Required<Omit<SiteChrome, "imageSettings">> & ImageOwner {
  const result = { ...defaultSiteChrome };
  for (const key of Object.keys(defaultSiteChrome) as Array<keyof typeof defaultSiteChrome>) {
    const value = content?.siteChrome?.[key];
    if (typeof value === "string") (result as Record<string, unknown>)[key] = value;
  }
  if (content?.siteChrome?.imageSettings) result.imageSettings = content.siteChrome.imageSettings;
  return result;
}

export function resolveSiteChromeUrl(value: string): string | null {
  const href = value.trim();
  if (!/^https?:\/\//i.test(href) || /[\s\\\u0000-\u001f\u007f]/.test(href)) return null;
  try {
    const url = new URL(href);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname && !url.username && !url.password ? href : null;
  } catch {
    return null;
  }
}

export function resolveSiteChromeImage(value: string): string | null {
  const source = value.trim();
  if (/[\\\u0000-\u001f\u007f]/.test(source)) return null;
  if (/^\/(?!\/)/.test(source)) return source;
  const href = resolveSiteChromeUrl(source);
  return href?.toLowerCase().startsWith("https://") ? href : null;
}

export function findSiteChromeValidationError(value: unknown): string | null {
  if (value === undefined) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "网站公共内容格式不正确";
  for (const [key, field] of Object.entries(value)) {
    if (key === "imageSettings") continue;
    if (!Object.hasOwn(defaultSiteChrome, key) || typeof field !== "string") return `网站公共内容字段格式不正确：${key}`;
    if ((key === "universityUrl" || key === "schoolUrl") && field.trim() && !resolveSiteChromeUrl(field)) return "标志官网链接必须是完整的 HTTP 或 HTTPS 地址";
    if ((key === "teamLogo" || key === "universityLogo" || key === "schoolLogo") && field.trim() && !resolveSiteChromeImage(field)) return "标志图片必须是站内路径或完整的 HTTPS 地址";
  }
  return null;
}
