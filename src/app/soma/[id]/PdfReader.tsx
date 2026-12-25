"use client";

import { useEffect, useRef, useState } from "react";

export default function PdfReader({ bookId }: { bookId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<any>(null);
  const renderRef = useRef<any>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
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
        loadingTask = pdfjs.getDocument({ url: `/api/books/${bookId}/file`, withCredentials: true });
        const pdf = await loadingTask.promise;
        if (!active) { await pdf.destroy(); return; }
        pdfRef.current = pdf;
        setPages(pdf.numPages);
        setPage(1);
        setError("");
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
        if (renderRef.current) {
          try { renderRef.current.cancel(); } catch {}
        }
        const pdfPage = await pdf.getPage(page);
        if (!active) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const fit = Math.max(180, width - 24) / base.width;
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
    <div className="pdf-reader-controls">
      <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(p => Math.max(1, p - 1))}>← Nyuma</button>
      <button type="button" disabled={page >= pages || loading} onClick={() => setPage(p => Math.min(pages, p + 1))}>Mbele →</button>
    </div>
  </section>;
}
