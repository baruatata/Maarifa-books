"use client";

import { useEffect, useRef, useState } from "react";

export default function EpubReader({ bookId, endpoint }: { bookId: string; endpoint?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const rendition = useRef<any>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let book: any;
    let active = true;
    async function openBook() {
      try {
        const module = await import("epubjs");
        const ePub = (module as any).default || module;
        book = ePub(endpoint || `/api/books/${bookId}/file`);
        rendition.current = book.renderTo(host.current, {
          width: "100%",
          height: "100%",
          flow: "scrolled-doc",
          spread: "none"
        });
        await rendition.current.display();
        if (active) setReady(true);
      } catch {
        if (active) setError("Kitabu hakijafunguka. Thibitisha coupon tena au jaribu baada ya muda.");
      }
    }
    openBook();
    return () => {
      active = false;
      try { book?.destroy(); } catch {}
    };
  }, [bookId, endpoint]);

  return <div className="epub-reader-shell">
    {!ready && !error && <div className="reader-loading">Kitabu kinafunguliwa...</div>}
    {error && <div className="reader-error">{error}</div>}
    <div ref={host} className="epub-reader-content" />
    <div className="epub-reader-controls">
      <button type="button" onClick={() => rendition.current?.prev()} aria-label="Ukurasa uliopita">← Nyuma</button>
      <button type="button" onClick={() => rendition.current?.next()} aria-label="Ukurasa unaofuata">Mbele →</button>
    </div>
  </div>;
}
