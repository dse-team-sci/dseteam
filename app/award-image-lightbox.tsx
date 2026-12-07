"use client";

import { sitePath } from "./site-path";
import { useEffect, useRef, useState } from "react";
import { SiteImage as ResponsiveSiteImage } from "./responsive-site-image";
import type { ImageSettings } from "./image-settings";
import { MarkdownInline } from "./markdown";

export function AwardImageLightbox({ image, label, settings }: { image: string; label: string; settings?: ImageSettings }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pointer = useRef({ x: 0, y: 0, dragged: false });
  const [open, setOpen] = useState(false);
  const originalHref = /^(https?:\/\/|\/(?!\/))/i.test(image) ? image : "";

  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, [open]);

  return <>
    <button className="journal-cover-image award-image-trigger" ref={trigger} type="button" aria-haspopup="dialog" aria-label={`查看大图：${label}`}
      onPointerDown={(event) => { pointer.current = { x: event.clientX, y: event.clientY, dragged: false }; }}
      onPointerMove={(event) => {
        if (event.buttons && Math.hypot(event.clientX - pointer.current.x, event.clientY - pointer.current.y) > 8) pointer.current.dragged = true;
      }}
      onPointerCancel={() => { pointer.current.dragged = true; }}
      onClick={(event) => {
        if (event.detail > 0 && pointer.current.dragged) return;
        if (!dialog.current || dialog.current.open) return;
        setOpen(true);
        dialog.current.showModal();
      }}>
      <ResponsiveSiteImage src={image} settings={settings} alt={label} loading="lazy" decoding="async" draggable={false} />
    </button>
    <dialog ref={dialog} className="award-image-dialog" aria-label={`${label}大图`}
      onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); }}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {open && <div className="award-image-dialog-content">
        <div className="award-image-dialog-toolbar">
          <p><MarkdownInline source={label} /></p>
          <button type="button" className="award-image-close" aria-label="关闭大图" autoFocus onClick={() => dialog.current?.close()}>关闭 <span aria-hidden="true">×</span></button>
        </div>
        <ResponsiveSiteImage settings={settings ? { alt: settings.alt, caption: settings.caption } : undefined} className="award-image-full" src={image} alt={label} decoding="async" />
        {originalHref && <a className="award-image-original" href={sitePath(originalHref)} target="_blank" rel="noopener noreferrer">打开原图 <span aria-hidden="true">↗</span></a>}
      </div>}
    </dialog>
  </>;
}
