import Link from "next/link";
import { notFound } from "next/navigation";
import { getPool } from "@/lib/db";
import EpubReader from "./EpubReader";

export const dynamic = "force-dynamic";

export default async function ReaderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let book: {id:string;title:string;author_name:string;file_format:string|null;full_file_key:string|null} | null = null;
  try {
    const result = await getPool().query(
      "select id,title,author_name,file_format,full_file_key from books where id=$1 and status='published'",
      [id]
    );
    book = result.rows[0] || null;
  } catch {
    return <main className="reader-unavailable"><h1>Reader haipatikani</h1><p>Database haijaunganishwa kwa sasa.</p><Link href="/">Rudi maktaba</Link></main>;
  }
  if (!book) notFound();
  if (!book.full_file_key) {
    return <main className="reader-unavailable"><h1>{book.title}</h1><p>Faili kamili la kitabu bado halijawekwa.</p><Link href="/">Rudi maktaba</Link></main>;
  }
  return <main className="book-reader-page">
    <header className="book-reader-header">
      <Link href="/" aria-label="Rudi MaarifaBooks">← Maktaba</Link>
      <div><strong>{book.title}</strong><span>{book.author_name}</span></div>
      <span className="reader-security-label">Usomaji salama</span>
    </header>
    {book.file_format === "epub"
      ? <EpubReader bookId={book.id} />
      : <iframe className="pdf-reader-frame" src={`/api/books/${book.id}/file`} title={book.title} />}
  </main>;
}
