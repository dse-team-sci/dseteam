import { publicPageMetadata } from "../public-page-metadata";
import { getSiteContent } from "../content";
import { appearanceStyle } from "../appearance";
import { SiteFooter, SiteHeader } from "../site-shell";
import { buildSearchIndex } from "../site-search";
import { SearchResults } from "./search-results";
import "../site-search.css";

export default function SearchPage() {
  const content = getSiteContent();
  const index = buildSearchIndex(content);
  return <main className="site-page search-page" style={appearanceStyle(content.appearance, content.appearanceMobile)}>
    <SiteHeader content={content} active="search" />
    <SearchResults index={index} />
    <SiteFooter content={content} />
  </main>;
}

export function generateMetadata() {
  return publicPageMetadata(getSiteContent(), "/search");
}
