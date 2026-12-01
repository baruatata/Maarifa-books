"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { createBookDraft, finishBookUpload } from "@/app/dashboard/kitabu/actions";
import { createFirstChapterPreview } from "@/lib/book-preview";

const MAX_BOOK = 100 * 1024 * 1024;
const MAX_PREVIEW = 35 * 1024 * 1024;

type Props = { onClose: () => void; onDone: () => void };

export function MaarifaAISellerUpload({ onClose, onDone }: Props) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setStatus("");
    const uploaded: string[] = [];
    let draftId = "";
    try {
      const form = new FormData(event.currentTarget);
      const title = String(form.get("title") || "").trim();
      const author = String(form.get("author_name") || "").trim();
      const description = String(form.get("description") || "").trim();
      const category = String(form.get("category") || "nyingine");
      const format = String(form.get("format") || "pdf");
      const language = String(form.get("language") || "sw");
      const price = Number(form.get("price_tzs") || 0);
      const bookFile = form.get("book_file");
      const coverFile = form.get("cover_file");
      if (!title || title.length > 180 || author.length > 160 || description.length > 3000) throw new Error("Kagua jina, mwandishi na maelezo ya kitabu.");
      if (!Number.isSafeInteger(price) || price < 0 || price > 100000000) throw new Error("Weka bei sahihi ya kitabu kwa TZS.");
      if (!["pdf", "epub"].includes(format) || !["sw", "en", "other"].includes(language)) throw new Error("Muundo au lugha ya kitabu si sahihi.");
      if (!(bookFile instanceof File) || !bookFile.size || !(coverFile instanceof File) || !coverFile.size) throw new Error("Chagua faili kamili la kitabu na picha ya jalada.");
      if (bookFile.size > MAX_BOOK) throw new Error("Faili la kitabu lisizidi MB 100.");
      if (coverFile.size > 8 * 1024 * 1024) throw new Error("Jalada lisizidi MB 8.");
      const bookValid = format === "pdf"
        ? bookFile.type === "application/pdf" || bookFile.name.toLowerCase().endsWith(".pdf")
        : bookFile.type === "application/epub+zip" || bookFile.type === "application/octet-stream" || bookFile.name.toLowerCase().endsWith(".epub");
      if (!bookValid) throw new Error("Faili halilingani na muundo uliochagua.");
      if (!["image/jpeg", "image/png", "image/webp"].includes(coverFile.type)) throw new Error("Jalada liwe JPG, PNG au WebP.");

      let preview: Blob | null = null;
      if (price > 0) {
        setStatus("Ninachambua kitabu na kuchagua Sura ya Kwanza...");
        preview = await createFirstChapterPreview(bookFile, format as "pdf" | "epub");
        if (preview.size > MAX_PREVIEW) throw new Error("Sampuli ya Sura ya Kwanza imezidi MB 35.");
      }

      const metadata = new FormData();
      for (const [key, value] of Object.entries({ title, author_name: author, description, category, format, language, price_tzs: String(price) })) metadata.set(key, value);
      const draft = await createBookDraft(metadata);
      if (!draft.ok) throw new Error(draft.error);
      draftId = draft.bookId;

      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Ingia tena ili kuendelea.");
      const base = user.id + "/" + draft.bookId + "/";
      const ext = format === "epub" ? "epub" : "pdf";
      const coverExt = coverFile.type === "image/png" ? "png" : coverFile.type === "image/webp" ? "webp" : "jpg";
      const filePath = base + "book." + ext;
      const coverPath = base + "cover." + coverExt;
      const previewPath = preview ? base + "preview." + ext : null;

      setStatus("Ninapakia faili la kitabu kwenye hifadhi salama...");
      const bookUpload = await supabase.storage.from("book-files").upload(filePath, bookFile, { upsert: false, contentType: bookFile.type || (format === "epub" ? "application/epub+zip" : "application/pdf") });
      if (bookUpload.error) throw new Error(bookUpload.error.message);
      uploaded.push(filePath);
      setStatus("Ninapakia jalada...");
      const coverUpload = await supabase.storage.from("book-files").upload(coverPath, coverFile, { upsert: false, contentType: coverFile.type });
      if (coverUpload.error) throw new Error(coverUpload.error.message);
      uploaded.push(coverPath);
      if (preview && previewPath) {
        setStatus("Ninapakia sampuli ya bure...");
        const previewUpload = await supabase.storage.from("book-files").upload(previewPath, preview, { upsert: false, contentType: format === "epub" ? "application/epub+zip" : "application/pdf" });
        if (previewUpload.error) throw new Error(previewUpload.error.message);
        uploaded.push(previewPath);
      }
      const finished = await finishBookUpload(draft.bookId, filePath, coverPath, previewPath);
      if (!finished.ok) throw new Error(finished.error);
      setStatus("Kitabu kimewasilishwa kwa Admin kwa ukaguzi. Hakitaonekana sokoni mpaka kiidhinishwe.");
      onDone();
    } catch (err) {
      if (uploaded.length) {
        try {
          const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
          await supabase.storage.from("book-files").remove(uploaded);
        } catch {}
      }
      setError(err instanceof Error ? err.message : "Imeshindikana kuwasilisha kitabu.");
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  return <section className="mai-upload">
    <div className="mai-upload-head"><strong>Wasilisha kitabu kupitia Maarifa AI</strong><button type="button" onClick={onClose} disabled={busy}>Funga</button></div>
    <p>Jaza taarifa, ambatisha kitabu na jalada. Kitabu kitaenda kwa Admin kwa ukaguzi; hakitachapishwa moja kwa moja.</p>
    <form onSubmit={submit}>
      <label>Jina la kitabu<input name="title" required maxLength={180} /></label>
      <label>Mwandishi<input name="author_name" maxLength={160} /></label>
      <label>Maelezo<textarea name="description" maxLength={3000} rows={3} /></label>
      <label>Kategoria<select name="category"><option value="elimu">Elimu</option><option value="biashara">Biashara</option><option value="maendeleo-binafsi">Maendeleo binafsi</option><option value="hadithi">Hadithi na fasihi</option><option value="dini">Dini</option><option value="teknolojia">Teknolojia</option><option value="nyingine">Nyingine</option></select></label>
      <div className="mai-upload-grid">
        <label>Muundo<select name="format"><option value="pdf">PDF</option><option value="epub">EPUB</option></select></label>
        <label>Lugha<select name="language"><option value="sw">Kiswahili</option><option value="en">English</option><option value="other">Nyingine</option></select></label>
      </div>
      <label>Bei kwa TZS (0 = bure)<input name="price_tzs" type="number" min="0" max="100000000" step="1" defaultValue="0" required /></label>
      <label>Faili kamili la kitabu (PDF/EPUB, hadi MB 100)<input name="book_file" type="file" accept=".pdf,.epub,application/pdf,application/epub+zip" required /></label>
      <label>Jalada (JPG/PNG/WebP, hadi MB 8)<input name="cover_file" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
      <p className="mai-upload-hint">Kwa kitabu cha kulipia, mfumo utatengeneza sampuli ya Sura ya Kwanza (hadi MB 35) moja kwa moja.</p>
      {status && <p role="status" className="mai-upload-status">{status}</p>}
      {error && <p role="alert" className="mai-upload-error">{error}</p>}
      <button className="mai-upload-submit" type="submit" disabled={busy}>{busy ? "Inachakata..." : "Thibitisha na wasilisha kwa ukaguzi"}</button>
    </form>
  </section>;
}
