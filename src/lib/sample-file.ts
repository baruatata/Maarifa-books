"use client";

import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";

function cleanEpubPath(base: string, href: string) {
  const parts = (base + href.split("#")[0].split("?")[0]).split("/");
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(decodeURIComponent(part));
  }
  return out.join("/");
}

async function makePdfSample(file: File): Promise<File> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url).toString();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parsed = await pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise;
  const pageTexts: string[] = [];
  for (let pageNo = 1; pageNo <= parsed.numPages; pageNo++) {
    const page = await parsed.getPage(pageNo);
    const text = await page.getTextContent();
    pageTexts.push(text.items.map((item: { str?: string }) => item.str || "").join(" "));
  }

  const firstChapter = /(?:chapter|sura(?:h)?|sehemu)(?:\\s+ya)?\\s+(?:1|01|one|i|kwanza)\\b/i;
  const nextChapter = /(?:chapter|sura(?:h)?|sehemu)(?:\\s+ya)?\\s+(?:2|02|two|ii|pili)\\b/i;
  let start = pageTexts.findIndex(text => firstChapter.test(text));
  let end = start >= 0 ? pageTexts.findIndex((text, index) => index > start && nextChapter.test(text)) : -1;
  if (start < 0) start = 0;
  if (end < 0) end = Math.min(parsed.numPages, start + 5);
  if (end <= start) end = Math.min(parsed.numPages, start + 5);

  const source = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const sample = await PDFDocument.create();
  const pageIndices = Array.from({ length: end - start }, (_, index) => start + index);
  const copied = await sample.copyPages(source, pageIndices);
  copied.forEach(page => sample.addPage(page));
  const output = await sample.save();
  return new File([new Blob([output], { type: "application/pdf" })], file.name.replace(/\\.pdf$/i, "") + "-sample.pdf", { type: "application/pdf" });
}

async function makeEpubSample(file: File): Promise<File> {
  const zip = await JSZip.loadAsync(file);
  const container = await zip.file("META-INF/container.xml")?.async("text");
  if (!container) throw new Error("EPUB hii haina muundo unaotambulika.");
  const containerDoc = new DOMParser().parseFromString(container, "application/xml");
  const opfPath = containerDoc.querySelector("rootfile")?.getAttribute("full-path");
  if (!opfPath) throw new Error("EPUB haijaonyesha faili lake la maudhui.");
  const opfText = await zip.file(opfPath)?.async("text");
  if (!opfText) throw new Error("Faili la maudhui la EPUB halijapatikana.");
  const opf = new DOMParser().parseFromString(opfText, "application/xml");
  const manifest = opf.querySelector("manifest");
  const spine = opf.querySelector("spine");
  if (!manifest || !spine) throw new Error("EPUB haina orodha ya sura.");
  const items = Array.from(manifest.querySelectorAll("item"));
  const byId = new Map(items.map(item => [item.getAttribute("id") || "", item]));
  const refs = Array.from(spine.querySelectorAll("itemref"));
  const firstRef = refs.find(ref => {
    const item = byId.get(ref.getAttribute("idref") || "");
    return item?.getAttribute("media-type") === "application/xhtml+xml";
  });
  if (!firstRef) throw new Error("Sampuli ya sura ya kwanza haikuweza kutambuliwa ndani ya EPUB.");
  const keepId = firstRef.getAttribute("idref");
  const base = opfPath.slice(0, opfPath.lastIndexOf("/") + 1);
  const keepItem = byId.get(keepId || "");
  const keepHref = keepItem?.getAttribute("href");
  if (!keepHref) throw new Error("Sura ya kwanza ya EPUB haipo.");
  const keepPath = cleanEpubPath(base, keepHref);

  for (const ref of refs) {
    if (ref !== firstRef) ref.remove();
  }
  for (const item of items) {
    const id = item.getAttribute("id") || "";
    const mediaType = item.getAttribute("media-type") || "";
    if (mediaType === "application/xhtml+xml" && id !== keepId) {
      const href = item.getAttribute("href");
      if (href) zip.remove(cleanEpubPath(base, href));
      item.remove();
    }
    if (item.getAttribute("properties")?.split(/\\s+/).includes("nav") && id !== keepId) {
      const props = (item.getAttribute("properties") || "").split(/\\s+/).filter(value => value !== "nav");
      if (props.length) item.setAttribute("properties", props.join(" "));
      else item.removeAttribute("properties");
    }
  }
  zip.file(opfPath, new XMLSerializer().serializeToString(opf));
  const output = await zip.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
  return new File([output], file.name.replace(/\\.epub$/i, "") + "-sample.epub", { type: "application/epub+zip" });
}

export async function createFirstChapterSample(file: File): Promise<File> {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) return makePdfSample(file);
  if (file.type === "application/epub+zip" || file.name.toLowerCase().endsWith(".epub")) return makeEpubSample(file);
  throw new Error("Tafadhali chagua PDF au EPUB.");
}
