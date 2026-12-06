import Link from "next/link";
import { HomeBackToTop } from "@/components/home-back-to-top";
import { createClient } from "@/lib/supabase/server";
import { LanguageText } from "@/components/language-provider";

type Book = { id: string; title: string; author_name: string | null; format: string; price_tzs: number; cover_path: string | null; category: string | null };
type HomeProps = { searchParams: Promise<{ q?: string; category?: string }> };

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[%,()]/g, "").slice(0, 80);
  const category = (params.category ?? "").trim().slice(0, 80);
  const supabase = await createClient();
  let query = supabase.from("books").select("id,title,author_name,format,price_tzs,cover_path,category").eq("status", "approved").order("created_at", { ascending: false }).limit(24);
  if (q) query = query.or(`title.ilike.%${q}%,author_name.ilike.%${q}%`);
  if (category) query = query.eq("category", category);
  const { data } = await query;
  const books = (data ?? []) as Book[];
  const categories = Array.from(new Set(books.map((book) => book.category).filter((value): value is string => Boolean(value))));
  const coverPaths = books.flatMap((book) => book.cover_path ? [book.cover_path] : []);
  const { data: signedCovers } = coverPaths.length ? await supabase.storage.from("book-files").createSignedUrls(coverPaths, 86400) : { data: [] };
  const covers = new Map((signedCovers ?? []).flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : []));

  return (
    <main className="duka-shell">
      <section className="duka-hero">
        <div>
          <p className="duka-eyebrow"><LanguageText sw="DUKA LA VITABU VYA KIDIJITALI" en="DIGITAL BOOKSTORE" /></p>
          <h1><LanguageText sw="Maarifa mapya, ukurasa baada ya ukurasa." en="New knowledge, page after page." /></h1>
          <p className="duka-lead"><LanguageText sw="Gundua vitabu vya Kiswahili na Kiingereza. Soma, sikiliza na jifunze popote ulipo." en="Discover books in Swahili and English. Read, listen and learn wherever you are." /></p>
          <form className="duka-search" action="/" method="get" role="search">
            <input type="search" name="q" defaultValue={q} placeholder="Tafuta kitabu au mwandishi..." aria-label="Tafuta kitabu au mwandishi" />
            {category ? <input type="hidden" name="category" value={category} /> : null}
            <button type="submit"><LanguageText sw="Tafuta" en="Search" /></button>
          </form>
          <div className="duka-actions">
            <Link className="duka-button" href="#vitabu"><LanguageText sw="Tazama vitabu" en="Explore books" /></Link>
            <Link className="duka-button duka-button-outline" href="/wauzaji"><LanguageText sw="Anza kuuza vitabu" en="Start selling" /></Link>
          </div>
        </div>
        <div className="duka-device" aria-hidden="true"><div className="duka-device-screen">
          <div className="duka-device-top"><strong>MaarifaBooks</strong><span>•••</span></div>
          <div className="duka-device-label"><LanguageText sw="VITABU VILIVYOCHAGULIWA" en="FEATURED BOOKS" /></div>
          <div className="duka-device-book"><i>01</i><span><b><LanguageText sw="Maarifa ya kila siku" en="Everyday knowledge" /></b><small>PDF · EPUB</small></span></div>
          <div className="duka-device-book"><i>02</i><span><b><LanguageText sw="Ukuaji binafsi" en="Personal growth" /></b><small>AUDIOBOOK</small></span></div>
          <div className="duka-device-book"><i>03</i><span><b><LanguageText sw="Biashara na maisha" en="Business and life" /></b><small>PDF · EPUB</small></span></div>
          <div className="duka-device-foot"><LanguageText sw="Maarifa yako, wakati wako." en="Your knowledge, your time." /></div>
        </div></div>
      </section>

      <section className="duka-section" id="vitabu">
        <div className="duka-section-head"><div><p className="duka-eyebrow"><LanguageText sw="MAKTABA YETU" en="OUR LIBRARY" /></p><h2>{q ? <LanguageText sw="Matokeo ya utafutaji" en="Search results" /> : category || <LanguageText sw="Vitabu vipya" en="New books" />}</h2></div><span className="duka-count">{books.length} <LanguageText sw="vitabu" en="books" /></span></div>
        <nav className="duka-categories" aria-label="Book categories">
          <Link className={!category ? "active" : ""} href={q ? `/?q=${encodeURIComponent(q)}` : "/"}><LanguageText sw="Vitabu vyote" en="All books" /></Link>
          {categories.map((item) => <Link className={category === item ? "active" : ""} href={`/?category=${encodeURIComponent(item)}${q ? `&q=${encodeURIComponent(q)}` : ""}`} key={item}>{item}</Link>)}
        </nav>
        {books.length === 0 ? <div className="duka-empty"><div className="duka-empty-icon">▤</div><h3>{q || category ? <LanguageText sw="Hakuna kitabu kilichopatikana" en="No books found" /> : <LanguageText sw="Maktaba inaanza kujengwa" en="The library is being built" />}</h3><p>{q || category ? <LanguageText sw="Jaribu neno jingine au ondoa kichujio cha kundi." en="Try another search term or clear the category filter." /> : <LanguageText sw="Vitabu vitaonekana hapa baada ya wauzaji kuviwasilisha na msimamizi kuviidhinisha." en="Books will appear here after sellers submit them and an administrator approves them." />}</p>{(q || category) && <Link href="/"><LanguageText sw="Ona vitabu vyote" en="View all books" /></Link>}</div> : (
          <div className="duka-book-grid">{books.map((book, index) => <Link href={`/kitabu/${book.id}`} className="duka-book-card" key={book.id} aria-label={`Angalia maelezo ya ${book.title}`}>
            <div className="duka-cover-wrap">{book.cover_path && covers.get(book.cover_path) ? <img className="duka-cover" src={covers.get(book.cover_path)!} alt={`Jalada la ${book.title}`} loading={index < 4 ? "eager" : "lazy"} fetchPriority={index < 4 ? "high" : "auto"} decoding="async" width={480} height={640} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw" /> : <div className="duka-cover-placeholder"><small>MAARIFABOOKS</small><strong>{book.title}</strong><span>{book.author_name ?? "Mwandishi"}</span></div>}<span className="duka-format">{book.format.toUpperCase()}</span></div>
            <div className="duka-book-info"><h3>{book.title}</h3><p>{book.author_name ?? <LanguageText sw="Mwandishi hajatajwa" en="Author not listed" />}</p><em className={book.price_tzs > 0 ? "duka-paid" : "duka-free"}>{book.price_tzs > 0 ? "TSh " + new Intl.NumberFormat("sw-TZ").format(book.price_tzs) : <LanguageText sw="BURE" en="FREE" />}</em></div>
          </Link>)}</div>
        )}
      </section>

      <section className="duka-seller"><div><p className="duka-eyebrow"><LanguageText sw="KWA WAANDISHI NA WACHAPISHAJI" en="FOR AUTHORS AND PUBLISHERS" /></p><h2><LanguageText sw="Kitabu chako kinaweza kuwafikia wasomaji wengi zaidi." en="Your book can reach more readers." /></h2><p><LanguageText sw="Omba kujiunga kama muuzaji. Weka kitabu bure au chagua bei yako. Malipo ya vitabu vya kulipia hufanyika moja kwa moja kwa muuzaji." en="Apply to become a seller. Offer your book for free or set your own price. Payments for paid books go directly to the seller." /></p></div><Link href="/wauzaji"><LanguageText sw="Anza kuuza vitabu" en="Start selling books" /> →</Link></section>
      <section className="duka-benefits">
        <article><span>▣</span><h3><LanguageText sw="Soma popote" en="Read anywhere" /></h3><p><LanguageText sw="Fungua vitabu vyako kupitia simu au kifaa chako." en="Open your books from your phone or device." /></p></article>
        <article><span>◈</span><h3><LanguageText sw="Chagua muundo" en="Choose your format" /></h3><p><LanguageText sw="Pata PDF, EPUB na vitabu vya kusikiliza." en="Find PDF, EPUB and audiobooks." /></p></article>
        <article><span>↗</span><h3><LanguageText sw="Jukwaa la waandishi" en="A platform for authors" /></h3><p><LanguageText sw="Wasilisha kitabu chako na kifike kwa wasomaji." en="Submit your book and reach more readers." /></p></article>
      </section>
      <footer className="duka-footer">MaarifaBooks <span>·</span> <LanguageText sw="Sehemu ya Lumbwa Digital" en="Part of Lumbwa Digital" /></footer>
      <HomeBackToTop />
    </main>
  );
}
