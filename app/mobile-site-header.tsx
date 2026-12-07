"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Menu links load each destination and its styles together. */
import { sitePath } from "./site-path";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SiteSearchForm } from "./site-search-form";

export function ResponsiveSiteHeader({ brand, currentLabel, navigation, universityUrl }: { brand: ReactNode; currentLabel: ReactNode; navigation: ReactNode; universityUrl: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [portalTarget, setPortalTarget] = useState<HTMLDivElement | null>(null);
  const dialogId = "site-mobile-navigation-dialog";
  const titleId = "site-mobile-navigation-title";

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 1024 && dialogRef.current?.open) dialogRef.current.close();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [isOpen]);

  function openMenu() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setIsOpen(true);
    closeRef.current?.focus();
  }

  function closeMenu() {
    dialogRef.current?.close();
  }

  return <div className="responsive-site-header" ref={containerRef}>
    <header className="site-header">
      <div className="container header-inner">
        {brand}
        <div className="header-search"><SiteSearchForm id="site-desktop-search" variant="header" /></div>
        <button className="mobile-navigation-toggle" type="button" ref={triggerRef} onClick={openMenu} aria-label="打开导航菜单" aria-expanded={isOpen} aria-controls={dialogId}>
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h18" /></svg>
        </button>
      </div>
      <div className="site-navigation">{!isOpen && navigation}</div>
      <dialog className="mobile-menu-dialog" id={dialogId} ref={dialogRef} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); closeMenu(); }} onClose={() => { setIsOpen(false); triggerRef.current?.focus(); }}>
        <div className="mobile-menu-topline">
          <div className="mobile-navigation-current" id={titleId}><span>当前栏目</span><strong>{currentLabel}</strong></div>
          <div className="mobile-menu-home-links">{universityUrl && <a href={sitePath(universityUrl)} target="_blank" rel="noopener noreferrer">学校首页</a>}<a href={sitePath("/")}>回到首页</a></div>
          <button className="mobile-menu-close" type="button" ref={closeRef} onClick={closeMenu} aria-label="关闭导航菜单">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6" /></svg>
          </button>
        </div>
        <div className="mobile-menu-links"><div ref={setPortalTarget} /><SiteSearchForm id="site-mobile-search" variant="menu" /></div>
      </dialog>
      {isOpen && portalTarget && createPortal(navigation, portalTarget)}
      <noscript><style>{`@container site-header (max-width: 1024px) {.site-page .site-navigation {display: block !important;} .site-page .mobile-navigation-toggle {display: none !important;} .site-page .header-search {display: block !important; width: 100%;} .site-page .header-inner {height: auto !important; flex-wrap: wrap; padding-bottom: 12px;}}`}</style></noscript>
    </header>
  </div>;
}
