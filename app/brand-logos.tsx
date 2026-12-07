/* eslint-disable @next/next/no-html-link-for-pages -- The team mark opens the public homepage. */
import { sitePath } from "./site-path";
import type { SiteContent } from "./content";
import { getSiteChrome, resolveSiteChromeImage } from "./site-chrome";
import { imageSettings } from "./image-settings";
import { ResponsiveSiteImage } from "./responsive-site-image";

export function BrandLogos({ content }: { content?: SiteContent } = {}) {
  const chrome = getSiteChrome(content);
  const teamLogo = resolveSiteChromeImage(chrome.teamLogo);
  const teamName = content?.siteName.trim() || "数据驱动的科学工程建模与计算团队";
  return <span className="brand-logos">
    {teamLogo && <a href={sitePath("/")} aria-label={`${teamName}首页`}><ResponsiveSiteImage className="brand-team-logo" src={teamLogo} settings={imageSettings(chrome, "teamLogo")} alt={teamName} width={64} height={64} /></a>}
  </span>;
}
