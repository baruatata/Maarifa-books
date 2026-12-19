"use client";

import { useEffect, useState } from "react";

type ReviewBook = {
  id: string;
  title: string;
  author_name: string;
  category: string;
  access_type: "free" | "paid";
  price_tzs: number;
  seller_name: string;
  seller_email: string;
  created_at: string;
};

export default function AdminBookReview() {
  const [books, setBooks] = useState<ReviewBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/books");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Orodha haijapatikana.");
      setBooks(data.books || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kupakia vitabu.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function decide(bookId: string, status: "published" | "rejected") {
    setBusy(bookId);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/books", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bookId, status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Uamuzi haujahifadhiwa.");
      setBooks(current => current.filter(book => book.id !== bookId));
      setMessage(status === "published" ? "Kitabu kimeidhinishwa na kuchapishwa." : "Kitabu kimekataliwa.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kuhifadhi uamuzi.");
    } finally {
      setBusy("");
    }
  }

  return <section className="admin-book-review">
    <div className="admin-book-review-heading"><div><p className="admin-eyebrow">UCHAPISHAJI</p><h2>Vitabu vinavyosubiri ukaguzi</h2></div><button type="button" onClick={load} disabled={loading}>Onyesha upya</button></div>
    {loading && <p className="admin-book-review-empty">Inapakia...</p>}
    {error && <p className="seller-book-error" role="alert">{error}</p>}
    {message && <p className="seller-book-success" role="status">{message}</p>}
    {!loading && !error && books.length === 0 && <p className="admin-book-review-empty">Hakuna kitabu kinachosubiri ukaguzi.</p>}
    <div className="admin-book-review-list">
      {books.map(book => <article key={book.id}>
        <div className="admin-book-review-info"><strong>{book.title}</strong><span>{book.author_name} · {book.category}</span><small>Muuzaji: {book.seller_name} ({book.seller_email})</small><small>{book.access_type === "free" ? "Bure" : `TSh ${Number(book.price_tzs).toLocaleString("en-US")}`}</small></div>
        <div className="admin-book-review-actions"><button type="button" disabled={!!busy} onClick={() => decide(book.id, "published")}>{busy === book.id ? "Inahifadhi..." : "Idhinisha"}</button><button type="button" className="reject" disabled={!!busy} onClick={() => decide(book.id, "rejected")}>Kataa</button></div>
      </article>)}
    </div>
  </section>;
}
