import { sitePath } from "./site-path";
import type { ReactNode } from "react";

export function SearchIcon() {
  return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 5 5" /></svg>;
}

export function SiteSearchForm({ id, defaultValue = "", variant = "page", resultType = "all" }: {
  id: string;
  defaultValue?: string;
  variant?: "header" | "menu" | "page";
  resultType?: string;
}) {
  const label = variant === "header" ? "顶部站内搜索" : variant === "menu" ? "菜单站内搜索" : "搜索网站内容";
  const buttonText: ReactNode = variant === "page" ? <span>搜索</span> : null;
  return <form className={`site-search-form site-search-form--${variant}`} role="search" aria-label={label} action={sitePath("/search")} method="get">
    {resultType !== "all" && <input type="hidden" name="type" value={resultType} />}
    <label className="site-search-label" htmlFor={id}>搜索关键字</label>
    <input id={id} name="q" type="search" placeholder="请输入搜索关键字" defaultValue={defaultValue} maxLength={160} required autoComplete="off" enterKeyHint="search" />
    <button type="submit" aria-label="搜索"><SearchIcon />{buttonText}</button>
  </form>;
}
