import type { MetadataRoute } from "next";
import { siteOrigin } from "./public-page-metadata";
import { sitePath } from "./site-path";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: sitePath("/") },
    sitemap: new URL(sitePath("/sitemap.xml"), siteOrigin()).href,
  };
}
