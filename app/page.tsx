import Link from "next/link";
import Image from "next/image";
import { getApprovedBooks, type ApprovedBook } from "@/lib/neon-catalog";

type Book = Pick<ApprovedBook, "id" | "title" | "author_name" | "format" | "price_tzs" | "cover_path" | "category">;
type HomeProps = { searchParams: Promise<{ q?: string; category?: string }> };

async function loadBooks(q: string, category: string) {
  try {
    const allBooks = await getApprovedBooks();
    const normalizedQuery = q.toLocaleLowerCase();
    return {
      books: allBooks.filter((book) => {
        const matchesQuery = !normalizedQuery ||
          `${book.title} ${book.author_name ?? ""}`.toLocaleLowerCase().includes(normalizedQuery);
        const matchesCategory = !category || book.category === category;
        return matchesQuery && matchesCategory;
      }).slice(0, q || category ? 1000 : 8),
      catalogueUnavailable: false,
    };
  } catch (error) {
    console.error("[MaarifaBooks homepage] Neon catalogue unavailable.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return { books: [] as Book[], catalogueUnavailable: true };
  }
}

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[%,()]/g, "").slice(0, 80);
  const category = (params.category ?? "").trim().slice(0, 80);
  const { books, catalogueUnavailable } = await loadBooks(q, category);

  return (
    <main className="ref-home">
      <div className="ref-wrap">
        <section className="ref-hero">
          <div>
            <Link className="ref-button" href="#vitabu">Tazama vitabu</Link>
            <Link className="ref-button ref-button-outline" href="/wauzaji">Anza kuuza vitabu</Link>
          </div>
        </section>
        <section className="ref-books" id="vitabu">
          <div className="ref-heading">
            <h2>{q || category ? "Matokeo ya utafutaji" : "Vitabu vipya"}</h2>
            <span>{books.length} vitabu</span>
          </div>
          {books.length === 0 ? (
            <div className="ref-empty">
              <h3>{catalogueUnavailable ? "Maktaba haipatikani kwa sasa" : q || category ? "Hakuna kitabu kilichopatikana" : "Maktaba bado haina vitabu vilivyoidhinishwa"}</h3>
              <p>{catalogueUnavailable ? "Huduma ya maktaba inakaguliwa. Tafadhali jaribu tena baada ya muda mfupi." : q || category ? "Jaribu kutafuta kwa jina jingine au ondoa kichujio." : "Vitabu vitaonekana hapa baada ya kuwasilishwa na kuidhinishwa."}</p>
              {(q || category) && <Link href="/">Rudi mwanzo</Link>}
            </div>
          ) : (
            <div className="ref-shelf">
              {books.map((book, index) => (
                <Link className="ref-book" href={`/kitabu/${book.id}`} key={book.id}>
                  <div className="ref-cover" style={{ backgroundColor: ["#0F766E", "#9A3412", "#1E3A8A", "#6B21A8", "#166534", "#92400E", "#9D174D", "#334155"][index % 8] }}>
                    {book.cover_path ? (
                      <Image
                        src={`/api/book-cover/${book.id}`}
                        alt={`Jalada la ${book.title}`}
                        fill
                        sizes="(max-width: 600px) 44vw, (max-width: 900px) 28vw, 220px"
                        priority={index === 0}
                        unoptimized
                      />
                    ) : (
                      <><i className="ref-format">{book.format.toUpperCase()}</i><span className="ref-initial">{book.title.trim().charAt(0).toUpperCase()}</span></>
                    )}
                    {book.format === "audiobook" && <span className="ref-audiobook-badge">♫ AUDIOBOOK</span>}
                  </div>
                  <div className="ref-info"><b>{book.title}</b><span className="ref-author">{book.author_name ?? "Mwandishi"}</span><em className={book.price_tzs > 0 ? "ref-paid" : "ref-free"}>{book.price_tzs > 0 ? `TSh ${new Intl.NumberFormat("sw-TZ").format(book.price_tzs)}` : "BURE"}</em></div>
                </Link>
              ))}
            </div>
          )}
          {!q && !category && <div className="ref-more"><Link className="ref-button" href="/vitabu">Tazama vitabu vyote</Link></div>}
          {(q || category) && <div className="ref-more"><Link className="ref-button" href="/vitabu">Fungua orodha ya vitabu vyote</Link></div>}
        </section>
        <section className="ref-seller">
          <div><small>KWA WAANDISHI NA WACHAPISHAJI</small><h2>Kitabu chako kinaweza kuwafikia wasomaji wengi zaidi.</h2><p>Omba kujiunga kama muuzaji. Chagua kuweka kitabu bure au kwa bei yako. Mteja hulipa moja kwa moja kwako kupitia WhatsApp.</p></div>
          <Link href="/wauzaji">Anza kuuza vitabu →</Link>
        </section>
      </div>
      <footer className="ref-footer"><div className="ref-wrap"><b>MaarifaBooks</b><span>MaarifaBooks by <a href="https://lumbwadigital.vercel.app">lumbwadigital</a></span></div></footer>
    </main>
  );
}
