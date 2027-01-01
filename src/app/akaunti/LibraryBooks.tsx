"use client";

import { useState } from "react";

export type LibraryBook = {
  id: string;
  title: string;
  author_name: string;
  category: string;
  access_type: "free" | "paid";
  price_tzs: number;
  cover_image_url: string | null;
};

export default function LibraryBooks({ books }: { books: LibraryBook[] }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function openBook(bookId: string) {
    setBusy(bookId);
    setError("");
    try {
      const response = await fetch(`/api/books/${bookId}/library-access`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kitabu hakijafunguka.");
      window.location.assign(data.redirectTo || `/soma/${bookId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kufungua kitabu.");
      setBusy("");
    }
  }

  if (!books.length) return <p className="library-empty">Bado huna vitabu kwenye maktaba yako. Vitabu vya bure na vile ulivyofungua kwa coupon vitaonekana hapa.</p>;

  return <>
    {error && <p className="seller-book-error" role="alert">{error}</p>}
    <div className="customer-library-grid">
      {books.map(book => <article className="customer-library-card" key={book.id}>
        <div className="customer-library-cover">
          {book.cover_image_url ? <img src={book.cover_image_url} alt={book.title} /> : <div className="customer-library-cover-fallback"><small>MAARIFABOOKS</small><strong>{book.title}</strong><span>{book.author_name}</span></div>}
        </div>
        <div className="customer-library-copy">
          <span className={book.access_type === "free" ? "library-access-free" : "library-access-paid"}>{book.access_type === "free" ? "BURE" : "UMEFUNGULIWA"}</span>
          <strong>{book.title}</strong>
          <small>{book.author_name}</small>
          <button type="button" disabled={busy === book.id} onClick={() => openBook(book.id)}>{busy === book.id ? "Inafungua..." : "Endelea kusoma"}</button>
        </div>
      </article>)}
    </div>
  </>;
}
