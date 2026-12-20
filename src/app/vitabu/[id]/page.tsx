import Link from "next/link";
import { notFound } from "next/navigation";
import { getPool } from "@/lib/db";
import BookActions from "./BookActions";

export const dynamic = "force-dynamic";

export default async function BookDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let book: {id:string;title:string;author_name:string;description:string;category:string;language:string;access_type:"free"|"paid";price_tzs:number;seller_name:string;seller_phone:string|null;cover_image_key:string|null;cover_image_url:string|null;has_sample:boolean} | null = null;
  try {
    const result = await getPool().query(
      `select b.id,b.title,b.author_name,b.description,b.category,b.language,b.access_type,b.price_tzs,
              b.cover_image_key,(b.sample_file_key is not null) as has_sample,case when b.cover_image_key is not null then '/api/books/' || b.id::text || '/cover' else null end as cover_image_url,a.full_name as seller_name,a.phone as seller_phone
       from books b join accounts a on a.id=b.seller_id
       where b.id=$1 and b.status='published'`,
      [id]
    );
    book = result.rows[0] || null;
  } catch {
    return <main className="book-detail-page"><h1>Maktaba haipatikani</h1><p>Database haijaunganishwa kwa sasa.</p><Link href="/">Rudi nyumbani</Link></main>;
  }
  if (!book) notFound();
  return <main className="book-detail-page">
    <header className="book-detail-header"><Link href="/">← Rudi maktaba</Link><span>Maarifa<strong>Books</strong></span></header>
    <section className="book-detail-content">
      <div className="book-detail-cover"><div className="book-detail-cover-inner">{book.cover_image_url && <img src={book.cover_image_url} alt={book.title} />}<small>MAARIFA BOOKS</small><strong>{book.title}</strong><span>{book.author_name}</span><i>SOMA · JIFUNZE · ENDELEA</i></div></div>
      <div className="book-detail-copy"><p className="admin-eyebrow">{book.category} · {book.language === "sw" ? "Kiswahili" : "English"}</p><h1>{book.title}</h1><p className="book-detail-author">Na {book.author_name}</p><p className="book-detail-description">{book.description || "Kitabu hiki kinapatikana kupitia MaarifaBooks."}</p><p className="book-detail-seller">Muuzaji: <strong>{book.seller_name}</strong></p>
        <BookActions bookId={book.id} accessType={book.access_type} priceTzs={book.price_tzs} sellerPhone={book.seller_phone} hasSample={book.has_sample}/>
      </div>
    </section>
  </main>;
}
