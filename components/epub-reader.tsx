"use client";

import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";

type Chapter = { title: string; html: string };
type Props = { url: string; title: string; closeHref: string };

function normalizePath(path: string) {
  const parts: string[] = [];
  for (const part of path.replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function dirname(path: string) {
  const index = path.lastIndexOf("/");
  return index < 0 ? "" : path.slice(0, index);
}

function safeChapterHtml(source: string, chapterPath: string, zip: JSZip) {
  const doc = new DOMParser().parseFromString(source, "text/html");
  doc.querySelectorAll("script,iframe,object,embed,form,input,button,textarea,select,video,audio,source,link,base,meta,style").forEach(node => node.remove());
  for (const element of Array.from(doc.body.querySelectorAll("*"))) {
    for (const attr of Array.from(element.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || name === "style" || name === "srcset" || name === "srcdoc") {
        element.removeAttribute(attr.name);
      }
    }
    const src = element.getAttribute("src");
    if (src) {
      const target = normalizePath(dirname(chapterPath) + "/" + src.split("#")[0].split("?")[0]);
      const file = zip.file(target);
      if (file && /^(img|image)$/i.test(element.tagName)) {
        // Object URLs are created after the document has been parsed below.
        element.setAttribute("data-epub-src", target);
      } else {
        element.removeAttribute("src");
      }
    }
    const href = element.getAttribute("href");
    if (href && !href.startsWith("#") && !/^https:\/\//i.test(href)) element.removeAttribute("href");
    if (element.tagName.toLowerCase() === "svg") element.remove();
  }
  return doc.body.innerHTML;
}

export default function EpubReader({ url, title, closeHref }: Props) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [index, setIndex] = useState(0);
  const [fontSize, setFontSize] = useState(18);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tocOpen, setTocOpen] = useState(false);
  const progress = useMemo(() => chapters.length ? Math.round(((index + 1) / chapters.length) * 100) : 0, [index, chapters.length]);

  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) throw new Error("Imeshindikana kupakua EPUB. Jaribu tena.");
        const zip = await JSZip.loadAsync(await response.arrayBuffer());
        const container = zip.file("META-INF/container.xml");
        if (!container) throw new Error("EPUB hii haina taarifa za msingi zinazohitajika.");
        const containerXml = new DOMParser().parseFromString(await container.async("text"), "application/xml");
        const opfPath = containerXml.getElementsByTagNameNS("*", "rootfile")[0]?.getAttribute("full-path");
        if (!opfPath) throw new Error("Faili la EPUB OPF halijapatikana.");
        const opfFile = zip.file(opfPath);
        if (!opfFile) throw new Error("Metadata ya EPUB haijapatikana.");
        const opf = new DOMParser().parseFromString(await opfFile.async("text"), "application/xml");
        const manifest = new Map<string, string>();
        Array.from(opf.getElementsByTagNameNS("*", "item")).forEach(item => {
          const id = item.getAttribute("id");
          const href = item.getAttribute("href");
          if (id && href) manifest.set(id, normalizePath(dirname(opfPath) + "/" + decodeURIComponent(href.split("#")[0])));
        });
        const spine = Array.from(opf.getElementsByTagNameNS("*", "itemref"))
          .map(item => manifest.get(item.getAttribute("idref") || ""))
          .filter((path): path is string => Boolean(path));
        if (!spine.length) throw new Error("EPUB hii haina sura zinazosomeka.");
        const loaded: Chapter[] = [];
        for (const path of spine) {
          const file = zip.file(path);
          if (!file) continue;
          const source = await file.async("text");
          const html = safeChapterHtml(source, path, zip);
          const doc = new DOMParser().parseFromString(source, "text/html");
          const chapterTitle = doc.querySelector("h1,h2,title")?.textContent?.trim() || `Sura ${loaded.length + 1}`;
          const sanitized = new DOMParser().parseFromString(html, "text/html");
          for (const image of Array.from(sanitized.body.querySelectorAll("[data-epub-src]"))) {
            const target = image.getAttribute("data-epub-src") || "";
            const imageFile = zip.file(target);
            if (!imageFile) { image.remove(); continue; }
            const blob = await imageFile.async("blob");
            const objectUrl = URL.createObjectURL(blob);
            objectUrls.push(objectUrl);
            image.setAttribute("src", objectUrl);
            image.removeAttribute("data-epub-src");
          }
          loaded.push({ title: chapterTitle, html: sanitized.body.innerHTML });
        }
        if (!loaded.length) throw new Error("Hakuna maudhui ya kusoma ndani ya EPUB hii.");
        if (!cancelled) {
          setChapters(loaded);
          setIndex(0);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "EPUB haikuweza kufunguliwa.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
      objectUrls.forEach(URL.revokeObjectURL);
    };
  }, [url]);

  const chapter = chapters[index];
  return <section className="epub-reader" aria-label="EPUB reader">
    <div className="epub-toolbar">
      <a className="epub-close" href={closeHref}>← Rudi</a>
      <div className="epub-toolbar-title">{title}</div>
      <div className="epub-tools">
        <button type="button" aria-label="Punguza maandishi" onClick={() => setFontSize(size => Math.max(14, size - 1))}>A−</button>
        <button type="button" aria-label="Ongeza maandishi" onClick={() => setFontSize(size => Math.min(28, size + 1))}>A+</button>
        <button type="button" onClick={() => setTocOpen(open => !open)}>Sura</button>
      </div>
    </div>
    {tocOpen && chapters.length > 0 && <nav className="epub-toc" aria-label="Orodha ya sura">
      {chapters.map((item, i) => <button key={i} type="button" className={i === index ? "active" : ""} onClick={() => { setIndex(i); setTocOpen(false); }}>{item.title}</button>)}
    </nav>}
    {loading ? <div className="epub-state">Inafungua kitabu chako…</div> : error ? <div className="epub-state epub-error" role="alert">{error}</div> : chapter ? <>
      <div className="epub-progress"><span style={{ width: progress + "%" }} /></div>
      <article className="epub-content" style={{ fontSize }} key={index} dangerouslySetInnerHTML={{ __html: chapter.html }} />
      <div className="epub-navigation">
        <button type="button" disabled={index === 0} onClick={() => setIndex(value => Math.max(0, value - 1))}>← Sura iliyopita</button>
        <span>{index + 1} / {chapters.length}</span>
        <button type="button" disabled={index >= chapters.length - 1} onClick={() => setIndex(value => Math.min(chapters.length - 1, value + 1))}>Sura inayofuata →</button>
      </div>
    </> : null}
  </section>;
}
