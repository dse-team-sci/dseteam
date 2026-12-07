export const SEARCH_QUERY_LIMIT = 160;
export const SEARCH_TERM_LIMIT = 16;
export const SEARCH_PAGE_SIZE = 15;

export const SEARCH_RESULT_TYPES = [
  { value: "team", label: "团队成员" },
  { value: "research", label: "研究方向" },
  { value: "publications", label: "论文著作" },
  { value: "projects", label: "科研项目" },
  { value: "awards", label: "荣誉获奖" },
  { value: "news", label: "团队动态" },
  { value: "education", label: "人才培养" },
  { value: "pages", label: "综合信息" },
] as const;
export type SearchResultType = typeof SEARCH_RESULT_TYPES[number]["value"];
export type SearchFilter = SearchResultType | "all";
export type SearchDocument = { id: string; title: string; section: string; href: string; text: string; type: SearchResultType };
export type SearchResult = SearchDocument & { snippet: string };
export type SearchResponse = {
  query: string; terms: string[]; results: SearchResult[]; total: number;
  type: SearchFilter; allTotal: number; counts: Record<SearchResultType, number>;
  page: number; pageSize: number; pageCount: number;
};

export function normalizeSearchType(value: string): SearchFilter {
  return SEARCH_RESULT_TYPES.some((item) => item.value === value) ? value as SearchResultType : "all";
}

export function normalizeSearchQuery(value: string) {
  return value.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").trim()
    .slice(0, SEARCH_QUERY_LIMIT).split(/\s+/).filter(Boolean).slice(0, SEARCH_TERM_LIMIT).join(" ");
}

function excerpt(text: string, terms: string[], length = 160) {
  if (text.length <= length) return text;
  const lower = text.toLowerCase();
  const positions = terms.map((term) => lower.indexOf(term)).filter((position) => position >= 0);
  const start = Math.max(0, Math.min(positions.length ? Math.min(...positions) - 45 : 0, text.length - length));
  return `${start > 0 ? "…" : ""}${text.slice(start, start + length)}${start + length < text.length ? "…" : ""}`;
}

export function searchDocuments(documents: SearchDocument[], rawQuery: string, rawPage: string | number = 1, rawType = "all"): SearchResponse {
  const query = normalizeSearchQuery(rawQuery);
  const type = normalizeSearchType(rawType);
  const terms = [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))];
  const matches = terms.length ? documents.flatMap((document, order) => {
    const title = document.title.toLowerCase();
    const section = document.section.toLowerCase();
    const all = `${title}\n${document.text.toLowerCase()}\n${section}`;
    if (!terms.every((term) => all.includes(term))) return [];
    const score = terms.filter((term) => title.includes(term)).length * 100
      + (title === query.toLowerCase() ? 1000 : title.includes(query.toLowerCase()) ? 500 : 0)
      + terms.filter((term) => section.includes(term)).length;
    return [{ document, score, order }];
  }).sort((a, b) => b.score - a.score || a.order - b.order) : [];
  const counts = Object.fromEntries(SEARCH_RESULT_TYPES.map((item) => [item.value, 0])) as Record<SearchResultType, number>;
  for (const match of matches) counts[match.document.type]++;
  const filtered = type === "all" ? matches : matches.filter((match) => match.document.type === type);
  const pageCount = Math.ceil(filtered.length / SEARCH_PAGE_SIZE);
  const requestedPage = typeof rawPage === "number" ? rawPage : /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Math.min(Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1), Math.max(1, pageCount));
  return {
    query, terms, type, counts, allTotal: matches.length, total: filtered.length, page, pageSize: SEARCH_PAGE_SIZE, pageCount,
    results: filtered.slice((page - 1) * SEARCH_PAGE_SIZE, page * SEARCH_PAGE_SIZE).map(({ document }) => ({
      ...document, snippet: document.text && document.text !== document.title ? excerpt(document.text, terms) : "",
    })),
  };
}

export function highlightSearchText(text: string, terms: readonly string[]) {
  const ranges: Array<{ start: number; end: number }> = [];
  const lower = text.toLowerCase();
  for (const term of terms) {
    if (!term) continue;
    let position = lower.indexOf(term.toLowerCase());
    while (position >= 0) {
      ranges.push({ start: position, end: position + term.length });
      position = lower.indexOf(term.toLowerCase(), position + term.length);
    }
  }
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: typeof ranges = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ ...range });
  }
  const parts: Array<{ text: string; match: boolean }> = [];
  let position = 0;
  for (const range of merged) {
    if (range.start > position) parts.push({ text: text.slice(position, range.start), match: false });
    parts.push({ text: text.slice(range.start, range.end), match: true });
    position = range.end;
  }
  if (position < text.length) parts.push({ text: text.slice(position), match: false });
  return parts;
}
