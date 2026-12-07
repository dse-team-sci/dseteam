"use client";

import type { JournalCover } from "./journal-covers";
import type { SiteContent } from "./content";
import { JournalCoverCard } from "./journal-cover-card";
import { ImageCarousel } from "./image-carousel";
import { getSiteChrome } from "./site-chrome";

export function JournalCoverCarousel({ covers, content }: { covers: JournalCover[]; content?: SiteContent }) {
  const chrome = getSiteChrome(content);
  return <ImageCarousel title={chrome.journalsTitle} label={`${chrome.journalsTitle}封面`}
    items={covers.map((cover) => ({ id: cover.id, content: <JournalCoverCard cover={cover} /> }))} />;
}
