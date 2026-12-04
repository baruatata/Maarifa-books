import Link from "next/link";
import { HomeBackToTop } from "@/components/home-back-to-top";
import { createClient } from "@/lib/supabase/server";
import { LanguageText } from "@/components/language-provider";

type Book = {
  id: string;
  title: string;
  author_name: string | null;
  format: string;
  price_tzs: number;
  cover_path: string | null;
  category: string | null;
};

type HomeProps = {
  searchParams: Promise<{ q?: string; category?: string; format?: string }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[%,()]/g, "").slice(0, 80);
  const category = (params.category ?? "").trim().slice(0, 80);
  const format = params.format === "audio" || params.format === "pdf" ? params.format : "";
  const supabase = await createClient();

  let query = supabase
    .from("books")
    .select("id,title,author_name,format,price_tzs,cover_path,category")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(24);

  if (q) query = query.or(`title.ilike.%${q}%,author_name.ilike.%${q}%`);
  if (category) query = query.eq("category", category);
  if (format === "audio") query = query.ilike("format", "%audio%");
  if (format === "pdf") query = query.ilike("format", "%pdf%");

  const { data } = await query;
  const books = (data ?? []) as Book[];
  const featured = books[0] ?? null;
  const libraryBooks = featured ? books.slice(1) : books;
  const categories = Array.from(new Set(books.map((book) => book.category).filter((value): value is string => Boolean(value))));

  const coverPaths = books.flatMap((book) => book.cover_path ? [book.cover_path] : []);
  const { data: signedCovers } = coverPaths.length
    ? await supabase.storage.from("book-files").createSignedUrls(coverPaths, 86400)
    : { data: [] };
  const covers = new Map(
    (signedCovers ?? []).flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])
  );

  const filterHref = (next: { category?: string; format?: string }) => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    const nextCategory = next.category ?? category;
    const nextFormat = next.format ?? format;
    if (nextCategory) search.set("category", nextCategory);
    if (nextFormat) search.set("format", nextFormat);
    const queryString = search.toString();
    return queryString ? `/?${queryString}` : "/";
  };

  const coverFor = (book: Book) => book.cover_path ? covers.get(book.cover_path) : undefined;
  const priceLabel = (price: number) => price > 0
    ? "TSh " + new Intl.NumberFormat("sw-TZ").format(price)
    : "BURE";

  return (
    <main className="home-shell storefront">
      <section className="featured-book" aria-label="Kitabu kilichoangaziwa">
        {featured ? (
          <>
            <Link href={`/kitabu/${featured.id}`} className="featured-cover-link" aria-label={`Angalia ${featured.title}`}>
              {coverFor(featured) ? (
                <img className="featured-cover" src={coverFor(featured)} alt={`Jalada la ${featured.title}`} />
              ) : (
                <div className="featured-cover featured-cover-placeholder"><strong>{featured.title}</strong><span>{featured.author_name ?? "Mwandishi"}</span></div>
              )}
            </Link>
            <div className="featured-copy">
              <p className="featured-eyebrow"><LanguageText sw="KITABU KILICHOANGAZIWA" en="FEATURED BOOK" /></p>
              <p className="featured-format">{featured.format}</p>
              <h1>{featured.title}</h1>
              <p className="featured-author">{featured.author_name ?? "Mwandishi hajatajwa"}</p>
              <p className="featured-description"><LanguageText sw="Karibu kusoma kitabu hiki kutoka katika maktaba ya MaarifaBooks." en="Discover this title from the MaarifaBooks digital library." /></p>
              <div className="featured-actions">
                <Link className="store-primary-button" href={`/kitabu/${featured.id}`}>{featured.price_tzs > 0 ? `Nunua (${priceLabel(featured.price_tzs)})` : <LanguageText sw="Soma kitabu" en="Read book" />}</Link>
                <Link className="store-secondary-button" href={`/kitabu/${featured.id}`}><LanguageText sw="Angalia maelezo" en="View details" /></Link>
              </div>
            </div>
          </>
        ) : (
          <div className="featured-empty">
            <p className="featured-eyebrow"><LanguageText sw="KARIBU MAARIFABOOKS" en="WELCOME TO MAARIFABOOKS" /></p>
            <h1><LanguageText sw="Maarifa yako yanaanzia hapa." en="Your next chapter starts here." /></h1>
            <p><LanguageText sw="Vitabu vitaonekana hapa baada ya kuidhinishwa na msimamizi." en="Books will appear here after administrator approval." /></p>
            <Link className="store-primary-button" href="/wauzaji"><LanguageText sw="Jiunge kama mwandishi" en="Join as an author" /></Link>
          </div>
        )}
      </section>

      <section className="home-section store-library" id="vitabu">
        <form className="store-toolbar" action="/" method="get" role="search">
          <label className="store-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" name="q" defaultValue={q} placeholder="Tafuta kitabu au mwandishi..." aria-label="Tafuta kitabu au mwandishi" />
            {category && <input type="hidden" name="category" value={category} />}
            {format && <input type="hidden" name="format" value={format} />}
          </label>
          <div className="format-switches" aria-label="Chuja aina ya kitabu">
            <Link className={!format || format === "pdf" ? "format-choice active" : "format-choice"} href={filterHref({ format: format === "pdf" ? "" : "pdf" })}>PDF</Link>
            <Link className={format === "audio" ? "format-choice active" : "format-choice"} href={filterHref({ format: format === "audio" ? "" : "audio" })}>Audiobook</Link>
          </div>
          <button className="store-search-submit" type="submit"><LanguageText sw="Tafuta" en="Search" /></button>
        </form>

        {categories.length > 0 && (
          <nav className="category-chips" aria-label="Makundi ya vitabu">
            <Link className={!category ? "active" : ""} href={filterHref({ category: "" })}><LanguageText sw="Vyote" en="All" /></Link>
            {categories.map((item) => (
              <Link className={category === item ? "active" : ""} href={filterHref({ category: item })} key={item}>{item}</Link>
            ))}
          </nav>
        )}

        <div className="home-section-head">
          <div>
            <p className="home-kicker"><LanguageText sw="MAKTABA YETU" en="OUR LIBRARY" /></p>
            <h2>{q || category || format ? <LanguageText sw="Vitabu vilivyopatikana" en="Matching books" /> : <LanguageText sw="Vitabu vya maktaba" en="Our books" />}</h2>
          </div>
          <span className="book-count">{books.length} <LanguageText sw="vitabu" en="books" /></span>
        </div>

        {books.length === 0 ? (
          <div className="home-empty">
            <div className="empty-book-icon">▤</div>
            <h3><LanguageText sw="Hakuna kitabu kilichopatikana" en="No books found" /></h3>
            <p><LanguageText sw="Jaribu neno jingine au badilisha kichujio." en="Try another search term or change the filters." /></p>
            <Link href="/"><LanguageText sw="Ona vitabu vyote" en="View all books" /></Link>
          </div>
        ) : (
          <div className="home-book-grid">
            {libraryBooks.map((book, index) => (
              <Link href={`/kitabu/${book.id}`} className="home-book-card" key={book.id} aria-label={`Angalia maelezo ya ${book.title}`}>
                {coverFor(book) ? (
                  <img className="home-book-cover" src={coverFor(book)} alt={`Jalada la ${book.title}`} loading={index < 4 ? "eager" : "lazy"} decoding="async" width={480} height={640} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw" />
                ) : (
                  <div className="home-book-placeholder"><span>MAARIFABOOKS</span><strong>{book.title}</strong><small>{book.author_name ?? "Mwandishi"}</small></div>
                )}
                <div className="home-book-info">
                  <span className="book-format-tag">{book.format}</span>
                  <h3>{book.title}</h3>
                  <p>{book.author_name ?? "Mwandishi hajatajwa"}</p>
                  <div className="home-book-meta"><strong>{priceLabel(book.price_tzs)}</strong><span><LanguageText sw="Angalia kitabu" en="View book" /> →</span></div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="home-seller">
        <div>
          <p className="home-kicker"><LanguageText sw="WEWE NI MWANDISHI?" en="ARE YOU AN AUTHOR?" /></p>
          <h2><LanguageText sw="Kitabu chako kinaweza kuwafikia wasomaji wengi zaidi." en="Your book can reach more readers." /></h2>
          <p><LanguageText sw="Jiunge na MaarifaBooks na ushiriki kazi zako na wasomaji." en="Join MaarifaBooks and share your work with readers." /></p>
        </div>
        <Link href="/wauzaji"><LanguageText sw="Jiunge kama mwandishi" en="Join as an author" /> <span aria-hidden="true">→</span></Link>
      </section>
      <footer className="home-footer">MaarifaBooks <span>·</span> by Lumbwa Digital</footer>
      <HomeBackToTop />
    </main>
  );
}
