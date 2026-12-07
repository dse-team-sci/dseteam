"use client";
import { sitePath } from "./site-path";
import { ThumbnailImage as ResponsiveSiteImage } from "./thumbnail-image";

/* eslint-disable @next/next/no-img-element -- Persisted article images retain their uploaded URLs and explicit loading priorities. */
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import useEmblaCarousel from "embla-carousel-react";
import type { HomeNewsItem } from "./home-news";
import { MarkdownInline } from "./markdown";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotionPreference(onChange: () => void) {
  const preference = window.matchMedia(motionQuery);
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
}
function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

export function HomeNewsCarousel({ items, label = "最新动态", onArticleClick, pauseNewsAutoplay = false }: {
  items: HomeNewsItem[];
  label?: string;
  onArticleClick?: (archiveIndex: number, articleIndex: number) => void;
  pauseNewsAutoplay?: boolean;
}) {
  const [viewportRef, carousel] = useEmblaCarousel({ loop: items.length > 1, align: "start" });
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const keyboardFocus = useRef<{ index: number; kind: "feature" | "dot" } | null>(null);
  const reducedMotion = useSyncExternalStore(subscribeMotionPreference, () => window.matchMedia(motionQuery).matches, () => true);
  const hidden = useSyncExternalStore(subscribeVisibility, () => document.hidden, () => false);

  useEffect(() => {
    if (!carousel) return;
    const select = () => setSelected(carousel.selectedScrollSnap());
    select();
    carousel.on("select", select).on("reInit", select);
    return () => { carousel.off("select", select).off("reInit", select); };
  }, [carousel]);

  useLayoutEffect(() => {
    const destination = keyboardFocus.current;
    if (!destination || destination.index !== selected) return;
    keyboardFocus.current = null;
    const selector = destination.kind === "feature" ? ".home-news-feature" : ".home-news-dot";
    rootRef.current?.querySelectorAll<HTMLElement>(selector)[selected]?.focus({ preventScroll: true });
  }, [selected]);

  useEffect(() => {
    if (!carousel || items.length < 2 || hovered || focused || pauseNewsAutoplay || reducedMotion || hidden) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (carousel.canScrollNext()) carousel.scrollNext();
      else carousel.scrollTo(0);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [carousel, items.length, hovered, focused, pauseNewsAutoplay, reducedMotion, hidden]);

  if (!items.length) return null;
  return <section className="home-news-carousel" aria-label={`${label}图片`} aria-roledescription="轮播"
    ref={rootRef}
    style={{ "--home-news-dot-count": items.length } as CSSProperties}
    data-selected={selected} data-ready={carousel ? "true" : "false"} tabIndex={items.length > 1 ? 0 : undefined}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    onKeyDown={(event) => {
      if (!carousel || items.length < 2 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const index = (carousel.selectedScrollSnap() + direction + items.length) % items.length;
      const origin = event.target as HTMLElement;
      keyboardFocus.current = origin.closest(".home-news-feature") ? { index, kind: "feature" }
        : origin.closest(".home-news-dot") ? { index, kind: "dot" } : null;
      carousel.scrollTo(index);
    }}>
    <div className="home-news-viewport" ref={viewportRef}>
      <ul className="home-news-track">
        {items.map((item, index) => {
          const image = <><ResponsiveSiteImage className="home-news-photo" src={item.thumbnail} settings={item.settings} alt={item.title} loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : undefined} /><span className="home-news-caption"><MarkdownInline source={item.title} /></span></>;
          return <li className="home-news-slide" key={`${item.archiveIndex}:${item.articleIndex}`} aria-roledescription="幻灯片" aria-label={`${index + 1} / ${items.length}`} aria-hidden={selected !== index}>
            {onArticleClick
              ? <button className="home-news-feature" type="button" title={item.title} tabIndex={selected === index ? 0 : -1} onClick={() => onArticleClick(item.archiveIndex, item.articleIndex)}>{image}</button>
              : <a className="home-news-feature" href={sitePath(item.href)} title={item.title} tabIndex={selected === index ? 0 : -1}>{image}</a>}
          </li>;
        })}
      </ul>
    </div>
    {items.length > 1 && <div className="home-news-pagination" aria-label="选择动态图片">
      {items.map((item, index) => <button className="home-news-dot" type="button" key={`${item.archiveIndex}:${item.articleIndex}`} aria-label={`查看第 ${index + 1} 条动态：${item.title}`} aria-pressed={selected === index} disabled={!carousel} onClick={() => carousel?.scrollTo(index)} />)}
    </div>}
  </section>;
}
