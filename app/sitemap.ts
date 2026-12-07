import { getSiteContent } from "./content";
import { publicSitemap } from "./public-page-metadata";

export const dynamic = "force-static";

export default async function sitemap() {
  return publicSitemap(await getSiteContent());
}
