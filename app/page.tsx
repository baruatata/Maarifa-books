import Link from "next/link";
import Image from "next/image";
import { getApprovedBooks, type ApprovedBook } from "@/lib/neon-catalog";
import { HomeSelfServiceButton } from "@/components/home-self-service-button";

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
      }).slice(0, q || category ? 1000 : 12),
      catalogueUnavailable: false,
    };
  } catch (error) {
    console.error("[MaarifaBooks homepage] Catalogue unavailable.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return { books: [] as Book[], catalogueUnavailable: true };
  }
}

const categories = [
  { label: "Vyote", value: "" },
  { label: "Biashara", value: "Biashara" },
  { label: "Elimu", value: "Elimu" },
  { label: "Maendeleo binafsi", value: "Maendeleo binafsi" },
  { label: "Dini na falsafa", value: "Dini na falsafa" },
  { label: "Fasihi", value: "Fasihi" },
];

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[%,()]/g, "").slice(0, 80);
  const category = (params.category ?? "").trim().slice(0, 80);
  const { books, catalogueUnavailable } = await loadBooks(q, category);

  return (
    <main className="mb2-home">
      <section className="mb2-search-band">
        <div className="mb2-container">
          <div className="mb2-eyebrow">MAKTABA YA KIDIJITALI</div>
          <h1>Maarifa huanza na <span>ukurasa mmoja.</span></h1>
          <p>Gundua vitabu, jifunze kitu kipya na endelea kukua kila siku.</p>
          <form action="/" method="get" className="mb2-search-form">
            <label className="mb2-search-label" htmlFor="book-search">Tafuta kitabu au mwandishi</label>
            <div className="mb2-search-row">
              <input id="book-search" name="q" type="search" defaultValue={q} placeholder="Mfano: biashara, uongozi, elimu..." />
              <button type="submit">Tafuta vitabu</button>
            </div>
          </form>
          <div className="mb2-search-note"><span>✓</span> Vitabu vya kidijitali • Soma popote • Jifunze muda wowote</div>
        </div>
      </section>

      <div className="mb2-container mb2-catalogue">
        <div className="mb2-section-head">
          <div><span className="mb2-kicker">CHAGUA UNACHOPENDA</span><h2>{q || category ? "Matokeo ya utafutaji" : "Gundua maktaba"}</h2></div>
          <Link href="/vitabu" className="mb2-all-link">Maktaba yote <span>→</span></Link>
        </div>
        <nav className="mb2-categories" aria-label="Makundi ya vitabu">
          {categories.map((item) => (
            <Link key={item.value || "all"} href={item.value ? `/?category=${encodeURIComponent(item.value)}` : "/"} className={category === item.value ? "active" : ""}>{item.label}</Link>
          ))}
        </nav>

        {books.length === 0 ? (
          <div className="mb2-empty">
            <div className="mb2-empty-icon">▤</div>
            <h3>{catalogueUnavailable ? "Maktaba haipatikani kwa sasa" : q || category ? "Hakuna kitabu kilichopatikana" : "Vitabu vinaandaliwa"}</h3>
            <p>{catalogueUnavailable ? "Huduma ya maktaba inakaguliwa. Tafadhali jaribu tena baadaye." : q || category ? "Jaribu maneno mengine au chagua kundi tofauti." : "Vitabu vitaonekana hapa mara tu vitakapowasilishwa na kuidhinishwa."}</p>
            {(q || category) && <Link href="/">Ondoa vichujio</Link>}
          </div>
        ) : (
          <div className="mb2-book-grid">
            {books.map((book, index) => (
              <Link className="mb2-book-card" href={`/kitabu/${book.id}`} key={book.id}>
                <div className="mb2-cover-wrap">
                  <div className="mb2-cover-shadow" />
                  <div className="mb2-cover" style={{ background: ["linear-gradient(145deg,#173c54,#071b2b)","linear-gradient(145deg,#8f3e2e,#401b20)","linear-gradient(145deg,#4d477e,#211c48)","linear-gradient(145deg,#3d745c,#153c2b)","linear-gradient(145deg,#a06b30,#51351c)"][index % 5] }}>
                    {book.cover_path ? <Image src={`/api/book-cover/${book.id}`} alt={`Jalada la ${book.title}`} fill sizes="(max-width: 600px) 42vw, (max-width: 900px) 26vw, 190px" unoptimized /> : <><span className="mb2-cover-format">{book.format.toUpperCase()}</span><span className="mb2-cover-initial">{book.title.trim().charAt(0).toUpperCase()}</span><span className="mb2-cover-title">{book.title}</span></>}
                    {book.format === "audiobook" && <span className="mb2-audio-tag">AUDIO</span>}
                  </div>
                </div>
                <div className="mb2-book-meta">
                  <strong>{book.title}</strong>
                  <span>{book.author_name ?? "Mwandishi"}</span>
                  <div><b className={book.price_tzs > 0 ? "paid" : "free"}>{book.price_tzs > 0 ? `TSh ${new Intl.NumberFormat("sw-TZ").format(book.price_tzs)}` : "BURE"}</b><i>Soma sasa ↗</i></div>
                </div>
              </Link>
            ))}
          </div>
        )}
        <div className="mb2-library-cta"><Link href="/vitabu">Fungua maktaba yote <span>→</span></Link></div>
      </div>

      <section className="mb2-help">
        <div className="mb2-container mb2-help-inner"><div><span className="mb2-help-kicker">TUNAKUSAIDIA</span><h2>Unahitaji msaada?</h2><p>Jihudumie kupata msaada kuhusu akaunti, vitabu na coupon.</p></div><HomeSelfServiceButton /></div>
      </section>
    </main>
  );
}
