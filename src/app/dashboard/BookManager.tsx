"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createFirstChapterSample } from "@/lib/sample-file";

type SellerBook = {
  id: string;
  title: string;
  author_name: string;
  category: string;
  access_type: "free" | "paid";
  price_tzs: number;
  status: string;
  created_at: string;
  has_full_file: boolean;
  has_sample_file: boolean;
  has_cover: boolean;
};

export default function BookManager({ books, approved }: { books: SellerBook[]; approved: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [accessType, setAccessType] = useState<"free" | "paid">("paid");
  const [uploading, setUploading] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");

  async function uploadFile(bookId: string, kind: "full" | "sample" | "cover", file?: File): Promise<boolean> {
    if (!file) return true;
    setUploading(bookId + kind);
    setUploadMessage("");
    setError("");
    try {
      const extension = file.name.split(".").pop()?.toLowerCase();
      const contentType = file.type || (extension === "pdf" ? "application/pdf" : extension === "epub" ? "application/epub+zip" : extension === "jpg" || extension === "jpeg" ? "image/jpeg" : extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "application/octet-stream");
      const details = { kind, fileName: file.name, contentType, size: file.size };
      const signed = await fetch(`/api/seller/books/${bookId}/upload-url`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(details) });
      const signedData = await signed.json();
      if (!signed.ok) throw new Error(signedData.error || "Imeshindikana kuandaa upakiaji.");
      const put = await fetch(signedData.uploadUrl, { method: "PUT", headers: { "content-type": contentType }, body: file });
      if (!put.ok) {
        const detail = await put.text().catch(() => "");
        throw new Error(`Hifadhi imekataa faili (HTTP ${put.status}). ${detail.slice(0, 180)}`);
      }
      const confirmed = await fetch(`/api/seller/books/${bookId}/confirm-upload`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...details, key: signedData.key }) });
      const confirmedData = await confirmed.json();
      if (!confirmed.ok) throw new Error(confirmedData.error || "Faili halijathibitishwa.");
      setUploadMessage(kind === "sample" ? "Sampuli ya sura ya kwanza imehifadhiwa." : "Faili limehifadhiwa kwa usalama.");
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upakiaji umeshindikana.");
      return false;
    } finally {
      setUploading("");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const fullFile = form.get("bookFile");
    const coverFile = form.get("coverFile");
    if (!(fullFile instanceof File) || !fullFile.size) {
      setError("Chagua PDF au EPUB ya kitabu kwanza.");
      return;
    }
    if (fullFile.size > 35 * 1024 * 1024) {
      setError("PDF/EPUB isizidi MB 35.");
      return;
    }
    setBusy(true);
    setMessage(accessType === "paid" ? "Mfumo unatengeneza sampuli ya sura ya kwanza..." : "Inatayarisha usajili wa kitabu...");
    setError("");
    let sampleFile: File | undefined;
    try {
      if (accessType === "paid") sampleFile = await createFirstChapterSample(fullFile);
      const payload = {
        title: String(form.get("title") || ""),
        authorName: String(form.get("authorName") || ""),
        description: String(form.get("description") || ""),
        category: String(form.get("category") || ""),
        language: String(form.get("language") || "sw"),
        accessType,
        priceTzs: accessType === "free" ? 0 : Number(form.get("priceTzs") || 0)
      };
      const response = await fetch("/api/seller/books", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kitabu hakijahifadhiwa. Jaribu tena.");
      const bookId = data.book?.id as string | undefined;
      if (!bookId) throw new Error("Kitabu kimehifadhiwa lakini kitambulisho hakikupatikana. Wasiliana na msaada.");
      setMessage("Taarifa zimehifadhiwa. Inapakia kitabu...");
      const fullUploaded = await uploadFile(bookId, "full", fullFile);
      if (!fullUploaded) {
        formElement.reset();
        setAccessType("paid");
        router.refresh();
        return;
      }
      if (sampleFile) {
        setMessage("Kitabu kimepakiwa. Inahifadhi sampuli ya sura ya kwanza...");
        const sampleUploaded = await uploadFile(bookId, "sample", sampleFile);
        if (!sampleUploaded) {
          formElement.reset();
          setAccessType("paid");
          router.refresh();
          return;
        }
      }
      if (coverFile instanceof File && coverFile.size) {
        const coverUploaded = await uploadFile(bookId, "cover", coverFile);
        if (!coverUploaded) {
          formElement.reset();
          setAccessType("paid");
          router.refresh();
          return;
        }
      }
      formElement.reset();
      setAccessType("paid");
      setMessage(accessType === "paid"
        ? "Kitabu na sampuli yake ya sura ya kwanza vimepakiwa. Sasa unaweza kutuma kitabu kwa ukaguzi."
        : "Kitabu kimepakiwa. Sasa unaweza kutuma kwa ukaguzi.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kusajili kitabu.");
    } finally {
      setBusy(false);
    }
  }

  async function retryFullUpload(bookId: string, file?: File, paid = false) {
    if (!file) return;
    setError("");
    let sample: File | undefined;
    try {
      if (paid) {
        setMessage("Mfumo unatengeneza sampuli ya sura ya kwanza...");
        sample = await createFirstChapterSample(file);
      }
      const fullOk = await uploadFile(bookId, "full", file);
      if (!fullOk) return;
      if (sample) {
        const sampleOk = await uploadFile(bookId, "sample", sample);
        if (!sampleOk) return;
      }
      setMessage("Faili la kitabu na sampuli vimehifadhiwa.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kuandaa sampuli.");
    }
  }

  async function retrySampleUpload(bookId: string, file?: File) {
    if (!file) return;
    setError("");
    try {
      setMessage("Mfumo unatengeneza upya sampuli ya sura ya kwanza...");
      const sample = await createFirstChapterSample(file);
      const ok = await uploadFile(bookId, "sample", sample);
      if (ok) {
        setMessage("Sampuli ya sura ya kwanza imehifadhiwa.");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kuandaa sampuli.");
    }
  }

  async function submitForReview(bookId: string) {
    setUploading(bookId + "review");
    setError("");
    setUploadMessage("");
    try {
      const response = await fetch(`/api/seller/books/${bookId}/submit`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kitabu hakijatumwa kwa ukaguzi.");
      setUploadMessage(data.message);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kutuma kitabu.");
    } finally {
      setUploading("");
    }
  }

  const statusLabel: Record<string, string> = {
    draft: "Rasimu",
    pending_review: "Inasubiri ukaguzi",
    published: "Kimechapishwa",
    rejected: "Kimekataliwa",
    archived: "Kimehifadhiwa"
  };

  return <div className="seller-book-manager">
    {approved && <section className="seller-book-form-card">
      <h2>Sajili kitabu</h2>
      <p>Jaza taarifa na chagua PDF/EPUB hapa hapa. Kwa kitabu cha kulipia, mfumo utatengeneza sampuli ya sura ya kwanza moja kwa moja.</p>
      <form onSubmit={submit} className="seller-book-form">
        <label>Jina la kitabu<input name="title" required minLength={2} maxLength={180} placeholder="Mfano: Safari ya Maarifa" /></label>
        <label>Jina la mwandishi<input name="authorName" required minLength={2} maxLength={120} placeholder="Jina la mwandishi" /></label>
        <label>Category<input name="category" required minLength={2} maxLength={60} placeholder="Mfano: Biashara" /></label>
        <label>Lugha<select name="language" defaultValue="sw"><option value="sw">Kiswahili</option><option value="en">English</option></select></label>
        <label>Aina ya kitabu<select value={accessType} onChange={event => setAccessType(event.target.value as "free" | "paid")}><option value="paid">Cha kulipia</option><option value="free">Bure</option></select></label>
        {accessType === "paid" && <label>Bei (TSh)<input name="priceTzs" type="number" min="1" max="100000000" step="1" required placeholder="Mfano: 10000" /></label>}
        <label className="seller-book-description">Maelezo<textarea name="description" rows={4} maxLength={5000} placeholder="Eleza kwa ufupi kuhusu kitabu..." /></label>
        <label>Faili kamili la kitabu (PDF/EPUB, hadi MB 35)<input name="bookFile" type="file" accept=".pdf,.epub,application/pdf,application/epub+zip" required disabled={busy} /></label>
        <label>Jalada (hiari, JPG/PNG/WebP)<input name="coverFile" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} /></label>
        <button type="submit" disabled={busy || !!uploading}>{busy ? "Inasajili na kupakia..." : "Sajili kitabu na pakia faili"}</button>
      </form>
      {message && <p className="seller-book-success" role="status">{message}</p>}
      {error && <p className="seller-book-error" role="alert">{error}</p>}
    </section>}
    <section className="seller-book-list-section">
      <div className="seller-book-list-heading"><h2>Vitabu vyangu</h2><span>{books.length} jumla</span></div>
      {books.length === 0 ? <div className="seller-book-empty">Bado hujaongeza kitabu.</div> : <div className="seller-book-list">
        {books.map(book => <article key={book.id}>
          <div className="seller-book-initial">{book.title.slice(0, 1).toUpperCase()}</div>
          <div className="seller-book-info"><strong>{book.title}</strong><span>{book.author_name} · {book.category}</span><small>{book.access_type === "free" ? "Bure" : `TSh ${Number(book.price_tzs).toLocaleString("en-US")}`}</small></div>
          <span className={`seller-book-status status-${book.status}`}>{statusLabel[book.status] || book.status}</span>
          {approved && <div className="seller-book-upload-controls">
            {!book.has_full_file && <label>Endelea kupakia kitabu (PDF/EPUB)<input type="file" accept=".pdf,.epub,application/pdf,application/epub+zip" disabled={!!uploading} onChange={event => retryFullUpload(book.id, event.target.files?.[0], book.access_type === "paid") } /></label>}
            {book.access_type === "paid" && <>{book.has_sample_file ? <small>Sampuli ya sura ya kwanza ipo</small> : book.has_full_file ? <label>Chagua tena PDF/EPUB ili mfumo utengeneze sampuli<input type="file" accept=".pdf,.epub,application/pdf,application/epub+zip" disabled={!!uploading} onChange={event => retrySampleUpload(book.id, event.target.files?.[0])} /></label> : <small>Sampuli itatengenezwa moja kwa moja unapopakia kitabu.</small>}</>}
            {book.has_full_file ? <small>Faili kamili limepakiwa</small> : <small>Faili kamili halijapakiwa</small>}
            {book.has_cover ? <small>Jalada lipo</small> : <label>Ongeza jalada (hiari)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!uploading} onChange={event => uploadFile(book.id, "cover", event.target.files?.[0]).then(() => router.refresh())} /></label>}
            {uploading.startsWith(book.id) && <small>Inapakia...</small>}
            {(book.status === "draft" || book.status === "rejected") && <button type="button" disabled={!!uploading || !book.has_full_file || (book.access_type === "paid" && !book.has_sample_file)} onClick={() => submitForReview(book.id)}>Tuma kwa ukaguzi</button>}
          </div>}
        </article>)}
      </div>}
      {uploadMessage && <p className="seller-book-success" role="status">{uploadMessage}</p>}
      {error && <p className="seller-book-error" role="alert">{error}</p>}
    </section>
  </div>;
}
