"use client";

import { useEffect, useRef, useState } from "react";

export default function EpubReader({ bookId, endpoint }: { bookId: string; endpoint?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const rendition = useRef<any>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [fontSize, setFontSize] = useState(100);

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
        rendition.current.themes.default({
          body: {
            "font-family": "Georgia, 'Times New Roman', serif",
            "font-size": `${fontSize}%`,
            "line-height": "1.75",
            "padding": "12px 20px",
            "color": "#263238",
            "overflow-wrap": "break-word"
          },
          p: { "margin": "0 0 1em" },
          img: { "max-width": "100%", height: "auto" }
        });
        await rendition.current.display();
        if (active) setReady(true);
      } catch (err) {
        console.error("[reader/epub] Failed to open book:", err);
        if (active) setError("Kitabu hakijafunguka. Hakikisha una ruhusa ya kusoma na ujaribu tena.");
      }
    }
    openBook();
    return () => {
      active = false;
      try { book?.destroy(); } catch {}
    };
  }, [bookId, endpoint]);

  useEffect(() => {
    rendition.current?.themes?.fontSize(`${fontSize}%`);
  }, [fontSize, ready]);

  return <section className="epub-reader-shell">
    <div className="epub-reader-toolbar">
      <span>{ready ? "Usomaji wa kitabu" : "Inafunguliwa..."}</span>
      <div className="pdf-zoom-controls">
        <button type="button" onClick={() => setFontSize(v => Math.max(80, v - 10))} aria-label="Punguza maandishi">A−</button>
        <button type="button" onClick={() => setFontSize(v => Math.min(160, v + 10))} aria-label="Ongeza maandishi">A+</button>
      </div>
    </div>
    {!ready && !error && <div className="reader-loading">Kitabu kinafunguliwa...</div>}
    {error && <div className="reader-error">{error}</div>}
    <div ref={host} className="epub-reader-content" />
    <div className="epub-reader-controls">
      <button type="button" onClick={() => rendition.current?.prev()} aria-label="Ukurasa uliopita">← Nyuma</button>
      <button type="button" onClick={() => rendition.current?.next()} aria-label="Ukurasa unaofuata">Mbele →</button>
    </div>
  </section>;
}
