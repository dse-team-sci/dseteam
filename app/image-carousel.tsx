"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import useEmblaCarousel from "embla-carousel-react";

const motionQuery = "(prefers-reduced-motion: reduce)";
const desktopQuery = "(min-width: 769px) and (hover: hover) and (pointer: fine)";
function subscribeMotionPreference(onChange: () => void) {
  const preference = window.matchMedia(motionQuery);
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
}

function subscribeDesktopPreference(onChange: () => void) {
  const preference = window.matchMedia(desktopQuery);
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
}

export function ImageCarousel({ title, label, items, className = "" }: {
  title: string; label: string; items: Array<{ id: string; content: ReactNode }>;
  className?: string;
}) {
  const [viewportRef, carousel] = useEmblaCarousel({ loop: items.length > 1, align: "start", duration: 32 });
  const viewportId = useId();
  const scrollbarRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ index: 0, count: 0, width: 0 });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [playback, setPlayback] = useState<boolean | null>(null);
  const reducedMotion = useSyncExternalStore(subscribeMotionPreference, () => window.matchMedia(motionQuery).matches, () => true);
  const desktop = useSyncExternalStore(subscribeDesktopPreference, () => window.matchMedia(desktopQuery).matches, () => false);
  const playing = !reducedMotion && (playback ?? desktop);
  const rotating = playing && !hovered && !focused;

  useEffect(() => {
    if (!carousel) return;
    const updatePosition = () => {
      const slides = carousel.slideNodes();
      const gap = parseFloat(getComputedStyle(carousel.containerNode()).columnGap) || 0;
      const width = slides.reduce((total, slide) => total + slide.offsetWidth, 0) + gap * Math.max(0, slides.length - 1);
      setPosition({ index: carousel.selectedScrollSnap(), count: carousel.scrollSnapList().length, width });
    };
    updatePosition();
    carousel.on("select", updatePosition).on("reInit", updatePosition);
    return () => { carousel.off("select", updatePosition).off("reInit", updatePosition); };
  }, [carousel]);

  useEffect(() => {
    const scrollbar = scrollbarRef.current;
    if (!scrollbar || position.count < 2) return;
    const range = scrollbar.scrollWidth - scrollbar.clientWidth;
    if (range <= 0) return;
    const index = Math.round(scrollbar.scrollLeft / range * (position.count - 1));
    if (index !== position.index) scrollbar.scrollLeft = position.index / (position.count - 1) * range;
  }, [position]);

  useEffect(() => {
    if (!carousel || position.count < 2 || !rotating) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (carousel.canScrollNext()) carousel.scrollNext();
      else carousel.scrollTo(0);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [carousel, position.count, rotating]);

  if (!items.length) return null;
  const count = Math.max(1, position.count || items.length);
  const current = Math.min(position.index + 1, count);
  const progress = count > 1 ? (current - 1) / (count - 1) * 100 : 0;
  return <section className={`journal-cover-carousel${className ? ` ${className}` : ""}`} aria-label={label} aria-roledescription="轮播"
    data-ready={carousel ? "true" : "false"} data-playback={playing ? "playing" : "paused"}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="journal-cover-toolbar">
      <span>{title}</span>
    </div>
    <div className="journal-cover-viewport" ref={viewportRef} id={viewportId} onPointerDownCapture={() => setPlayback(false)}>
      <ul className="journal-cover-track">
        {items.map((item) => <li className="journal-cover-slide" key={item.id}>{item.content}</li>)}
      </ul>
    </div>
    <div className="image-carousel-scrollbar" ref={scrollbarRef} role="scrollbar" tabIndex={0}
      aria-label={`${title}横向滚动条`} aria-orientation="horizontal" aria-controls={viewportId}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Number(progress.toFixed(2))} aria-valuetext={`第 ${current} 组，共 ${count} 组`}
      onKeyDown={(event) => {
        if (!carousel || count < 2) return;
        const step = Math.max(1, carousel.slidesInView().length);
        const destinations: Record<string, number> = { ArrowLeft: current - 2, ArrowRight: current, Home: 0, End: count - 1, PageUp: current - 1 - step, PageDown: current - 1 + step };
        const next = destinations[event.key];
        if (next === undefined) return;
        event.preventDefault();
        setPlayback(false);
        carousel.scrollTo(Math.max(0, Math.min(count - 1, next)), reducedMotion);
      }}
      onPointerDown={() => setPlayback(false)} onWheel={() => setPlayback(false)}
      onScroll={(event) => {
        if (!carousel || count < 2) return;
        const scrollbar = event.currentTarget;
        const range = scrollbar.scrollWidth - scrollbar.clientWidth;
        if (range <= 0) return;
        const index = Math.round(scrollbar.scrollLeft / range * (count - 1));
        if (index !== carousel.selectedScrollSnap()) carousel.scrollTo(index, reducedMotion);
      }}>
      <div aria-hidden="true" style={{ width: position.width ? `${position.width}px` : "100%", height: 1 }} />
    </div>
  </section>;
}
