"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type SellerBook = {
  id: string;
  title: string;
  author_name: string;
  category: string;
  access_type: "free" | "paid";
  price_tzs: number;
  status: string;
  created_at: string;
};

export default function BookManager({ books, approved }: { books: SellerBook[]; approved: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [accessType, setAccessType] = useState<"free" | "paid">("paid");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setMessage("");
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      title: String(form.get("title") || ""),
      authorName: String(form.get("authorName") || ""),
      description: String(form.get("description") || ""),
      category: String(form.get("category") || ""),
      language: String(form.get("language") || "sw"),
      accessType,
      priceTzs: accessType === "free" ? 0 : Number(form.get("priceTzs") || 0)
    };
    try {
      const response = await fetch("/api/seller/books", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Kitabu hakijahifadhiwa. Jaribu tena.");
        return;
      }
      formElement.reset();
      setAccessType("paid");
      setMessage("Taarifa za kitabu zimehifadhiwa kama rasimu. Faili la PDF/EPUB litaongezwa kwenye hatua ya hifadhi salama.");
      router.refresh();
    } catch {
      setError("Imeshindikana kuwasiliana na seva. Jaribu tena.");
    } finally {
      setBusy(false);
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
      <h2>Ongeza kitabu</h2>
      <p>Weka taarifa za msingi za kitabu. Kwa sasa kinahifadhiwa kama rasimu hadi kipengele cha kupakia faili salama kikamilike.</p>
      <form onSubmit={submit} className="seller-book-form">
        <label>Jina la kitabu<input name="title" required minLength={2} maxLength={180} placeholder="Mfano: Safari ya Maarifa" /></label>
        <label>Jina la mwandishi<input name="authorName" required minLength={2} maxLength={120} placeholder="Jina la mwandishi" /></label>
        <label>Category<input name="category" required minLength={2} maxLength={60} placeholder="Mfano: Biashara" /></label>
        <label>Lugha<select name="language" defaultValue="sw"><option value="sw">Kiswahili</option><option value="en">English</option></select></label>
        <label>Aina ya kitabu<select value={accessType} onChange={event => setAccessType(event.target.value as "free" | "paid")}><option value="paid">Cha kulipia</option><option value="free">Bure</option></select></label>
        {accessType === "paid" && <label>Bei (TSh)<input name="priceTzs" type="number" min="1" max="100000000" step="1" required placeholder="Mfano: 10000" /></label>}
        <label className="seller-book-description">Maelezo<textarea name="description" rows={4} maxLength={5000} placeholder="Eleza kwa ufupi kuhusu kitabu..." /></label>
        <button type="submit" disabled={busy}>{busy ? "Inahifadhi..." : "Hifadhi rasimu"}</button>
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
        </article>)}
      </div>}
    </section>
  </div>;
}
