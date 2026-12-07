"use client";

import { sitePath } from "../site-path";
import { SiteSearchForm } from "../site-search-form";
import { highlightSearchText, searchDocuments, SEARCH_RESULT_TYPES, type SearchDocument, type SearchFilter, type SearchResponse } from "../site-search-query";
import { useStaticQuery } from "../use-static-query";

function Highlight({ text, terms }: { text: string; terms: readonly string[] }) {
  return <>{highlightSearchText(text, terms).map((part, index) => part.match ? <mark key={index}>{part.text}</mark> : part.text)}</>;
}

function searchHref(query: string, page: number, type: SearchFilter) {
  const params = new URLSearchParams({ q: query, page: String(page) });
  if (type !== "all") params.set("type", type);
  return `/search?${params}`;
}

function SearchResultsContent({ response }: { response: SearchResponse }) {
  const { query, terms, results, total, page, pageCount, type, counts, allTotal } = response;
  const filters = [{ value: "all" as const, label: "全部", count: allTotal }, ...SEARCH_RESULT_TYPES.map((item) => ({ ...item, count: counts[item.value] }))];
  const first = Math.max(1, Math.min(page - 2, pageCount - 4));
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => first + index);
  return <section className="search-content container" aria-labelledby="site-search-title">
    <nav className="search-breadcrumb" aria-label="当前位置"><a href={sitePath("/")}>首页</a><span aria-hidden="true">/</span><span aria-current="page">搜索</span></nav>
    <header className="search-heading"><h1 id="site-search-title">{query ? "搜索结果" : "站内搜索"}</h1><p>查找团队成员、研究方向、论文、获奖与团队动态。</p></header>
    <SiteSearchForm id="site-search-page-query" defaultValue={query} variant="page" resultType={type} />
    {!query ? <div className="search-empty"><h2>输入关键词，查找站内内容</h2><p>支持中文和英文；多个关键词请用空格分隔。</p></div>
      : <>
        <nav className="search-filters" aria-label="按结果类型筛选">
          {filters.map((filter) => <a key={filter.value} href={sitePath(searchHref(query, 1, filter.value))} aria-current={type === filter.value ? "page" : undefined}>
            {filter.label}<span>（{filter.count}）</span>
          </a>)}
        </nav>
        <p className="search-summary">关键词 <strong>“{query}”</strong>，找到 <strong>{total}</strong> 条结果{total > 0 && <span> · 第 {page} / {pageCount} 页</span>}</p>
        {results.length ? <ol className="search-results" start={(page - 1) * response.pageSize + 1}>
          {results.map((result) => <li className="search-result" key={result.id}>
            <p className="search-result-section">{result.section}</p>
            <h2><a href={sitePath(result.href)}><Highlight text={result.title} terms={terms} /></a></h2>
            {result.snippet && <p className="search-result-snippet"><Highlight text={result.snippet} terms={terms} /></p>}
          </li>)}
        </ol> : <div className="search-empty"><h2>没有找到相关内容</h2><p>{type !== "all" && allTotal > 0 ? <><a href={sitePath(searchHref(query, 1, "all"))}>查看全部 {allTotal} 条结果</a>，或选择其他内容类型。</> : "请尝试更短的关键词，或检查输入的名称。"}</p></div>}
        {pageCount > 1 && <nav className="search-pagination" aria-label="搜索结果分页">
          {page > 1 && <a href={sitePath(searchHref(query, page - 1, type))} rel="prev">上一页</a>}
          {pages.map((number) => number === page ? <span key={number} aria-current="page">{number}</span> : <a key={number} href={sitePath(searchHref(query, number, type))} aria-label={`第 ${number} 页`}>{number}</a>)}
          {page < pageCount && <a href={sitePath(searchHref(query, page + 1, type))} rel="next">下一页</a>}
        </nav>}
      </>}
  </section>;
}

export function SearchResults({ index }: { index: SearchDocument[] }) {
  const params = useStaticQuery();
  const response = searchDocuments(index, params.get("q") ?? "", params.get("page") ?? "1", params.get("type") ?? "all");
  return <SearchResultsContent response={response} />;
}
