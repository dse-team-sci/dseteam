import type { ReactNode } from "react";
import { MarkdownInline, MarkdownText } from "./markdown";

const levels = ["研究生", "本科生"] as const;

type AwardLevel = (typeof levels)[number];
type AwardEntry = { name: string; date: string; award: string; issuer: string };

function parseAwardEntries(source: string): AwardEntry[] | null {
  const entries: AwardEntry[] = [];
  for (const paragraph of source.trim().split(/\n\s*\n/)) {
    const match = paragraph.match(/^([^，\n]+)，(\d{4})\.(\d{1,2})，([^\n]+)，([^，\n]+)$/)
      ?? paragraph.match(/^([^，\n]+)，(\d{4})\.(\d{1,2})，([^，\n]+)$/);
    if (!match || Number(match[3]) < 1 || Number(match[3]) > 12) return null;
    entries.push({
      name: match[1].trim(),
      date: `${match[2]}-${match[3].padStart(2, "0")}`,
      award: match[4].trim(),
      issuer: match[5]?.trim() ?? "",
    });
  }
  return entries.sort((a, b) =>
    Number(b.award.includes("国家奖学金")) - Number(a.award.includes("国家奖学金"))
    || b.date.localeCompare(a.date));
}

function parseAwardGroups(source: string): { introduction: string; groups: Record<AwardLevel, string> } | null {
  const matches = [...source.matchAll(/^##\s+(本科生|研究生)\s*$/gm)];
  if (matches.length !== levels.length || new Set(matches.map((match) => match[1])).size !== levels.length) return null;

  const introduction = source.slice(0, matches[0].index).trim();
  const groups = {} as Record<AwardLevel, string>;

  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    const level = match[1] as AwardLevel;
    const start = (match.index ?? 0) + match[0].length;
    // 兼容已有正文的分类标题，页面统一按学历展示。
    groups[level] = source.slice(start, matches[index + 1]?.index)
      .replace(/^###\s+(科创竞赛|荣誉称号)\s*$/gm, "").trim();
  }

  return { introduction, groups };
}

export function StudentAwards({ source, beforeGroups }: { source: string; beforeGroups?: ReactNode }) {
  const awards = parseAwardGroups(source);
  if (!awards) return <>{beforeGroups}<MarkdownText source={source} /></>;

  return <div className="student-awards-content">
    {awards.introduction && <MarkdownText source={awards.introduction} className="student-awards-introduction" />}
    {beforeGroups}
    <div className="student-awards-columns">
      {levels.map((level) => {
        const entries = parseAwardEntries(awards.groups[level]);
        return <section className="student-awards-column" key={level} aria-labelledby={`student-awards-${level}`}>
          <div className="student-awards-column-heading">
            <h2 id={`student-awards-${level}`}>{level}</h2>
            {entries && <span className="student-awards-count">{entries.length} 条</span>}
          </div>
          {entries ? <ul className="student-awards-list">
            {entries.map((entry, index) => <li className="student-award-entry" key={index}>
              <strong className="student-award-name"><MarkdownInline source={entry.name} /></strong>，
              <time dateTime={entry.date}>{entry.date.replace("-", ".")}</time>，
              <MarkdownInline source={entry.award} />{entry.issuer && <>，<MarkdownInline source={entry.issuer} /></>}
            </li>)}
          </ul> : <div className="student-awards-fallback"><MarkdownText source={awards.groups[level]} /></div>}
        </section>;
      })}
    </div>
  </div>;
}
