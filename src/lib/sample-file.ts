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
  // Keep PDF processing on the stable pdf-lib path. Loading PDF.js and its
  // worker in the browser caused a runtime "undefined is not a function"
  // failure on some mobile browsers before the upload could begin.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const source = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const pageCount = source.getPageCount();
  if (pageCount < 1) throw new Error("PDF haina kurasa zinazosomeka.");
  const sample = await PDFDocument.create();
  const pageIndices = Array.from({ length: Math.min(pageCount, 5) }, (_, index) => index);
  const copied = await sample.copyPages(source, pageIndices);
  for (const page of copied) sample.addPage(page);
  const output = await sample.save();
  const arrayBuffer = output.buffer.slice(output.byteOffset, output.byteOffset + output.byteLength) as ArrayBuffer;
  return new File([arrayBuffer], file.name.replace(/\\.pdf$/i, "") + "-sample.pdf", { type: "application/pdf" });
}

async function makeEpubSample(file: File): Promise<File> {
  const zip = await JSZip.loadAsync(file);
  const containerFile = zip.file("META-INF/container.xml");
  const container = containerFile ? await containerFile.async("text") : null;
  if (!container) throw new Error("EPUB hii haina muundo unaotambulika.");
  const containerDoc = new DOMParser().parseFromString(container, "application/xml");
  const opfPath = containerDoc.querySelector("rootfile")?.getAttribute("full-path");
  if (!opfPath) throw new Error("EPUB haijaonyesha faili lake la maudhui.");
  const opfFile = zip.file(opfPath);
  const opfText = opfFile ? await opfFile.async("text") : null;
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
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return makePdfSample(file);
  if (file.type === "application/epub+zip" || name.endsWith(".epub")) return makeEpubSample(file);
  throw new Error("Tafadhali chagua PDF au EPUB.");
}
