import type { CSSProperties } from "react";
import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";
import "./academic.css";
import "./home.css";
import "./contact.css";
import "./education.css";
import "./people-overviews.css";
import "./detail-pages.css";
import "./image-carousel-controls.css";
import "./public-typography.css";
import { defaultSiteChrome } from "./site-chrome";
import { sitePath } from "./site-path";

const teamIcon = {
  url: sitePath(defaultSiteChrome.teamLogo),
  type: "image/svg+xml",
  sizes: "any",
};

export const metadata: Metadata = {
  title: "数据驱动的科学工程建模与计算团队",
  description: "西安工程大学数据驱动的科学工程建模与计算团队。",
  // Public pages opt in through publicPageMetadata; editor and account routes stay unindexed.
  robots: { index: false, follow: false },
  icons: {
    icon: teamIcon,
    shortcut: teamIcon,
  },
};

const siteBackgrounds = {
  "--image-research-abstract": `url("${sitePath("/research-abstract.png")}")`,
  "--image-editorial-hero": `url("${sitePath("/editorial-hero.png")}")`,
  "--image-ai-math-agents": `url("${sitePath("/ai-math-agents.png")}")`,
  "--image-campus-hero": `url("${sitePath("/campus-hero-user.png")}")`,
  "--image-campus-sky": `url("${sitePath("/campus-sky.png")}")`,
} as CSSProperties;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased" style={siteBackgrounds}>{children}</body>
    </html>
  );
}
