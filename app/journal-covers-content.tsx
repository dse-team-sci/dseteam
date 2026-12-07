import type { ArchiveItem, SiteContent } from "./content";
import { DetailLayout } from "./detail-layout";
import { JournalCoverCard } from "./journal-cover-card";
import { selectJournalCovers } from "./journal-covers";
import { getSiteChrome } from "./site-chrome";
import { MarkdownInline } from "./markdown";

export function JournalCoversContent({ content, section }: { content: SiteContent; section: ArchiveItem }) {
  const covers = selectJournalCovers(section, content);
  const chrome = getSiteChrome(content);
  const publicationHref = `/archive/${encodeURIComponent(section.slug)}`;
  return <DetailLayout title={chrome.journalsTitle} breadcrumbs={[
    { title: content.sectionTitles.outcomes, href: "/outcomes" },
    { title: section.title, href: publicationHref },
    { title: chrome.journalsTitle },
  ]} back={{ title: section.title, href: publicationHref }}>
    {covers.length > 0 ? <>
      {chrome.journalsIntro && <p className="detail-introduction"><MarkdownInline source={chrome.journalsIntro.replaceAll("{count}", String(covers.length))} /></p>}
      <ul className="journal-cover-grid">
        {covers.map((cover) => <li className="journal-cover-item" key={cover.id}><JournalCoverCard cover={cover} /></li>)}
      </ul>
    </> : <p className="education-empty">期刊资料待补充。</p>}
  </DetailLayout>;
}
