"use client";

import { useEffect, useRef, useState } from "react";

type Chapter = { title: string; page: number };

export default function PdfReader({ bookId, endpoint }: { bookId: string; endpoint?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<any>(null);
  const renderRef = useRef<any>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const observer = new ResizeObserver(entries => {
      const next = entries[0]?.contentRect.width || 0;
      if (next > 0) setWidth(next);
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    let loadingTask: any;
    async function load() {
      try {
        setLoading(true);
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        loadingTask = pdfjs.getDocument({ url: endpoint || `/api/books/${bookId}/file`, withCredentials: true });
        const pdf = await loadingTask.promise;
        if (!active) { await pdf.destroy(); return; }
        pdfRef.current = pdf;
        setPages(pdf.numPages);
        setPage(1);
        setError("");
        const outline = await pdf.getOutline();
        const found: Chapter[] = [];
        async function collect(items: any[]) {
          for (const item of items || []) {
            if (item.dest) {
              try {
                const destination = typeof item.dest === "string" ? await pdf.getDestination(item.dest) : item.dest;
                if (destination?.[0]) {
                  const pageIndex = await pdf.getPageIndex(destination[0]);
                  found.push({ title: String(item.title || `Sura ${pageIndex + 1}`), page: pageIndex + 1 });
                }
              } catch {}
            }
            if (item.items?.length) await collect(item.items);
          }
        }
        await collect(outline || []);
        if (active) setChapters(found.sort((a, b) => a.page - b.page));
      } catch {
        if (active) setError("PDF haijafunguka. Hakikisha una ruhusa ya kusoma na ujaribu tena.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
      try { renderRef.current?.cancel(); } catch {}
      try { pdfRef.current?.destroy(); } catch {}
      try { loadingTask?.destroy(); } catch {}
    };
  }, [bookId]);

  useEffect(() => {
    let active = true;
    async function draw() {
      const pdf = pdfRef.current;
      const canvas = canvasRef.current;
      if (!pdf || !canvas || !width) return;
      try {
        try { renderRef.current?.cancel(); } catch {}
        const pdfPage = await pdf.getPage(page);
        if (!active) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const availableWidth = Math.max(220, width - 20);
        const fit = availableWidth / base.width;
        const viewport = pdfPage.getViewport({ scale: fit * zoom });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const context = canvas.getContext("2d");
        if (!context) return;
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        renderRef.current = pdfPage.render({ canvasContext: context, viewport });
        await renderRef.current.promise;
      } catch (err: any) {
        if (active && err?.name !== "RenderingCancelledException") setError("Ukurasa haujaweza kuonyeshwa. Jaribu tena.");
      }
    }
    draw();
    return () => { active = false; try { renderRef.current?.cancel(); } catch {} };
  }, [page, zoom, width, pages]);

  return <section className="pdf-mobile-reader" aria-label="Kisomaji cha PDF">
    <div className="pdf-reader-toolbar">
      <span>Ukurasa {pages ? page : "—"} / {pages || "—"}</span>
      {chapters.length > 0 && <label className="pdf-chapter-picker">
        <span>Sura</span>
        <select value={chapters.filter(c => c.page <= page).at(-1)?.page ?? ""} onChange={e => setPage(Number(e.target.value))}>
          <option value="" disabled>Chagua sura</option>
          {chapters.map((chapter, index) => <option key={`${chapter.page}-${index}`} value={chapter.page}>{chapter.title}</option>)}
        </select>
      </label>}
      <div className="pdf-zoom-controls">
        <button type="button" onClick={() => setZoom(v => Math.max(.75, +(v - .15).toFixed(2)))} aria-label="Punguza ukubwa">A−</button>
        <button type="button" onClick={() => setZoom(v => Math.min(2, +(v + .15).toFixed(2)))} aria-label="Ongeza ukubwa">A+</button>
      </div>
    </div>
    <div className="pdf-reader-viewport" ref={hostRef}>
      {loading && <p className="reader-loading">Kitabu kinafunguliwa...</p>}
      {error && <p className="reader-error">{error}</p>}
      <canvas ref={canvasRef} className="pdf-reader-canvas" />
    </div>
    {chapters.length === 0 && !loading && <p className="pdf-no-chapters">Kitabu hiki hakina orodha ya sura iliyohifadhiwa ndani ya PDF.</p>}
    <div className="pdf-reader-controls">
      <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(p => Math.max(1, p - 1))}>← Nyuma</button>
      <button type="button" disabled={page >= pages || loading} onClick={() => setPage(p => Math.min(pages, p + 1))}>Mbele →</button>
    </div>
  </section>;
}
