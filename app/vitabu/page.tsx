import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getApprovedBooks } from "@/lib/neon-catalog";

const siteUrl = "https://maarifabooks.vercel.app";

type Book = { id: string; title: string; author_name: string | null; format: string; price_tzs: number; cover_path: string | null };
type BooksProps = { searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ searchParams }: BooksProps): Promise<Metadata> {
  const { q } = await searchParams;
  return {
    title: "Vitabu Vyote vya Kiswahili na Kiingereza",
    description: "Gundua na tafuta vitabu vya kidijitali vya Kiswahili na Kiingereza kwenye MaarifaBooks. Soma vitabu, angalia waandishi na pata vitabu vipya.",
    alternates: { canonical: `${siteUrl}/vitabu` },
    robots: q?.trim() ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: "website",
      title: "Vitabu Vyote | MaarifaBooks",
      description: "Tafuta na gundua vitabu vya kidijitali vya Kiswahili na Kiingereza.",
      url: `${siteUrl}/vitabu`,
      siteName: "MaarifaBooks",
      locale: "sw_TZ",
    },
  };
}

export default async function AllBooks({ searchParams }: BooksProps) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[%,()]/g, "").slice(0, 80);
  let books: Book[] = [];
  let catalogueUnavailable = false;
  try {
    const allBooks = await getApprovedBooks();
    const normalizedQuery = q.toLocaleLowerCase();
    books = allBooks.filter((book) =>
      !normalizedQuery ||
      `${book.title} ${book.author_name ?? ""}`.toLocaleLowerCase().includes(normalizedQuery)
    );
  } catch (error) {
    catalogueUnavailable = true;
    console.error("[MaarifaBooks books page] Neon catalogue unavailable.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }


  return (
    <main className="ref-home">
      <div className="ref-wrap">
        <section className="ref-books" id="vitabu">
          <div className="ref-heading"><h1>Vitabu Vyote</h1><span>{books.length} vitabu</span></div>
          <form className="ref-search" action="/vitabu" method="get" role="search">
            <input type="search" name="q" defaultValue={q} placeholder="Tafuta kitabu au mwandishi" aria-label="Tafuta kitabu au mwandishi" />
            <button type="submit">Tafuta</button>
          </form>
          {books.length === 0 ? (
            <div className="ref-empty">
              <h3>{catalogueUnavailable ? "Maktaba haipatikani kwa sasa" : q ? "Hakuna kitabu kilichopatikana" : "Bado hakuna vitabu vilivyoidhinishwa"}</h3>
              <p>{catalogueUnavailable ? "Huduma ya maktaba inakaguliwa. Tafadhali jaribu tena baada ya muda mfupi." : q ? "Jaribu jina jingine la kitabu au mwandishi." : "Vitabu vitaonekana hapa baada ya kuidhinishwa."}</p>
            </div>
          ) : (
            <div className="ref-shelf">
              {books.map((book, index) => (
                <Link className="ref-book" href={`/kitabu/${book.id}`} key={book.id}>
                  <div className="ref-cover" style={{ backgroundColor: ["#0F766E", "#9A3412", "#1E3A8A", "#6B21A8", "#166534", "#92400E", "#9D174D", "#334155"][index % 8] }}>
                    {book.cover_path ? <Image src={`/api/book-cover/${book.id}`} alt={`Jalada la ${book.title}`} fill sizes="(max-width: 600px) 44vw, (max-width: 900px) 28vw, 220px" priority={index === 0} unoptimized /> : <><i className="ref-format">{book.format.toUpperCase()}</i><span className="ref-initial">{book.title.trim().charAt(0).toUpperCase()}</span></>}
                    {book.format === "audiobook" && <span className="ref-audiobook-badge">♫ AUDIOBOOK</span>}
                  </div>
                  <div className="ref-info"><b>{book.title}</b><span className="ref-author">{book.author_name ?? "Mwandishi"}</span><em className={book.price_tzs > 0 ? "ref-paid" : "ref-free"}>{book.price_tzs > 0 ? `TSh ${new Intl.NumberFormat("sw-TZ").format(book.price_tzs)}` : "BURE"}</em></div>
                </Link>
              ))}
            </div>
          )}
          <div className="ref-more"><Link className="ref-button" href="/">Rudi mwanzo</Link></div>
        </section>
      </div>
    </main>
  );
}
