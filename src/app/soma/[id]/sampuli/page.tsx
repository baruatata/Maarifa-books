import Link from "next/link";
import { notFound } from "next/navigation";
import { getPool } from "@/lib/db";
import EpubReader from "../EpubReader";

export const dynamic = "force-dynamic";

export default async function SampleReaderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getPool().query(
    "select id,title,author_name,file_format,sample_file_key from books where id=$1 and status='published' and access_type='paid'",
    [id]
  );
  const book = result.rows[0];
  if (!book || !book.sample_file_key) notFound();

  return <main className="book-reader-page">
    <header className="book-reader-header">
      <Link href={`/vitabu/${id}`}>← Rudi kwenye kitabu</Link>
      <div><strong>{book.title} — Sampuli</strong><span>{book.author_name} · Sura ya kwanza</span></div>
      <span className="reader-security-label">Soma bure</span>
    </header>
    {book.file_format === "epub"
      ? <EpubReader bookId={book.id} endpoint={`/api/books/${book.id}/sample`} />
      : <iframe className="pdf-reader-frame" src={`/api/books/${book.id}/sample`} title={`Sampuli ya ${book.title}`} />}
    <div className="sample-purchase-cta">
      <p>Umesoma sampuli ya sura ya kwanza. Ili kuendelea na kitabu kizima, lipa muuzaji kisha omba coupon.</p>
      <Link href={`/vitabu/${id}`}>Nunua kitabu kizima / Omba coupon</Link>
    </div>
  </main>;
}
