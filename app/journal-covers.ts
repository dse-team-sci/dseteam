import type { ArchiveItem, SiteContent } from "./content";
import catalogue from "./data/journal-covers.json";
import { publicationColumnIndices } from "./publication-links";
import { resolveSiteChromeImage, resolveSiteChromeUrl } from "./site-chrome";

import type { ImageOwner } from "./image-settings";

export type JournalCover = ImageOwner & {
  id: string;
  title: string;
  aliases: string[];
  image: string;
  sourceUrl: string;
  sourceImageUrl: string;
  issue: string;
  imageLabel?: string;
};

export function getJournalCatalogue(content?: Pick<SiteContent, "journalCovers">): JournalCover[] {
  return content?.journalCovers ?? catalogue as JournalCover[];
}

export function findJournalCatalogueValidationError(value: unknown): string | null {
  if (value === undefined) return null;
  if (!Array.isArray(value)) return "期刊封面目录格式不正确";
  const ids = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)
      || ["id", "title", "image", "sourceUrl", "sourceImageUrl", "issue"].some((key) => typeof item[key] !== "string")
      || (item.imageLabel !== undefined && typeof item.imageLabel !== "string")
      || !Array.isArray(item.aliases) || item.aliases.some((alias: unknown) => typeof alias !== "string")) return "期刊封面字段格式不正确";
    if (!item.id.trim() || ids.has(item.id)) return "期刊封面标识不能为空或重复";
    ids.add(item.id);
    if (item.image.trim() && !resolveSiteChromeImage(item.image)) return "期刊封面图片必须是站内路径或完整的 HTTPS 地址";
    if ([item.sourceUrl, item.sourceImageUrl].some((url) => url.trim() && !resolveSiteChromeUrl(url))) return "期刊官网和来源链接必须是完整的 HTTP 或 HTTPS 地址";
  }
  return null;
}

function journalName(value: string) {
  return value.normalize("NFKC").replace(/[《》]/g, "").replace(/[,，]\s*(?=\d)[\s\S]*$/, "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function publicationIntroduction(section: Pick<ArchiveItem, "slug" | "columns" | "rows">) {
  if (section.slug !== "publications") return "";
  const journalIndex = section.columns.findIndex((column) => /期刊|^journal$/i.test(column.trim()));
  const { titleIndex } = publicationColumnIndices(section.columns);
  if (journalIndex < 0 || titleIndex < 0) return "";
  const rows = section.rows.filter((row) => row[titleIndex]?.trim());
  if (!rows.length) return "";
  const books = rows.filter((row) => /专著|著作|出版社|\b(?:book|monograph)\b/i.test(row[journalIndex] ?? "")).length;
  const papers = rows.length - books;
  const achievements = [papers > 0 ? "自2020年后，发表高水平论文30余篇" : "", books > 0 ? `出版专著${books}部` : ""].filter(Boolean).join("，");
  return `团队围绕非线性动力学、科学计算与数据驱动建模开展研究，${achievements}，展示理论研究、计算方法及工程应用方面的成果。`;
}

export function selectJournalCovers(section: Pick<ArchiveItem, "slug" | "columns" | "rows">, content?: Pick<SiteContent, "journalCovers">): JournalCover[] {
  if (section.slug !== "publications") return [];
  const journalIndex = section.columns.findIndex((column) => /期刊|^journal$/i.test(column.trim()));
  const { titleIndex } = publicationColumnIndices(section.columns);
  if (journalIndex < 0 || titleIndex < 0) return [];
  const covers: JournalCover[] = [];
  const seen = new Set<string>();
  for (const row of section.rows) {
    if (!row[titleIndex]?.trim()) continue;
    const name = journalName(row[journalIndex] ?? "");
    const cover = getJournalCatalogue(content).find((item) => item.aliases.some((alias) => journalName(alias) === name));
    if (!cover || seen.has(cover.id)) continue;
    covers.push(cover);
    seen.add(cover.id);
  }
  return covers;
}
