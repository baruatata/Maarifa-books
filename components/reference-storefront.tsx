"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Book = {
  id: string;
  title: string;
  author_name: string | null;
  format: string;
  price_tzs: number;
  cover_url: string | null;
  category: string | null;
};

type Props = { books: Book[] };

const money = (price: number) =>
  price > 0 ? "TSh " + new Intl.NumberFormat("sw-TZ").format(price) : "BURE";

const faqs = [
  {
    q: "Mfumo wa kulipia vitabu na Coupon unafanyaje kazi?",
    a: "Soma sampuli ya bure. Ukipenda kuendelea, wasiliana na muuzaji kupitia WhatsApp, lipa moja kwa moja kwake, kisha atakutumia coupon ya kufungua kitabu kizima.",
  },
  {
    q: "Sehemu ya Jihudumie inafanya kazi gani?",
    a: "Jihudumie ni sehemu ya wateja wa MaarifaBooks. Unatumia namba yako ya simu na OTP ya SMS kuthibitisha akaunti yako ili kusimamia vitabu na kupata msaada.",
  },
  {
    q: "Je, muuzaji anapata kiasi gani kwa mauzo yake?",
    a: "Kwa mfumo wa sasa, mteja hulipa moja kwa moja kwa muuzaji kupitia WhatsApp. Muuzaji anawajibika kuthibitisha malipo na kumtumia mteja coupon.",
  },
];

export function ReferenceStorefront({ books }: Props) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [priceFilter, setPriceFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [slide, setSlide] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savedOpen, setSavedOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("maarifabooks-saved");
      if (saved) setSavedIds(JSON.parse(saved));
    } catch {
      setSavedIds([]);
    }
  }, []);

  useEffect(() => {
    if (books.length < 2) return;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % Math.min(books.length, 4)), 4800);
    return () => window.clearInterval(timer);
  }, [books.length]);

  const categories = useMemo(
    () => Array.from(new Set(books.map((book) => book.category).filter((item): item is string => Boolean(item)))),
    [books],
  );
  const featured = books.slice(0, 4);
  const activeBook = featured[slide] ?? featured[0] ?? null;

  const filteredBooks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const filtered = books.filter((book) => {
      const matchesSearch = !query || book.title.toLocaleLowerCase().includes(query) || (book.author_name ?? "").toLocaleLowerCase().includes(query);
      const matchesCategory = category === "all" || book.category === category;
      const matchesPrice = priceFilter === "all" || (priceFilter === "free" ? book.price_tzs <= 0 : book.price_tzs > 0);
      return matchesSearch && matchesCategory && matchesPrice;
    });
    if (sortBy === "price-asc") filtered.sort((a, b) => a.price_tzs - b.price_tzs);
    if (sortBy === "title-asc") filtered.sort((a, b) => a.title.localeCompare(b.title, "sw"));
    return filtered;
  }, [books, search, category, priceFilter, sortBy]);

  const freeCount = books.filter((book) => book.price_tzs <= 0).length;
  const formatsCount = new Set(books.map((book) => book.format.toLowerCase())).size;
  const savedBooks = books.filter((book) => savedIds.includes(book.id));

  function toggleSaved(id: string) {
    setSavedIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      try { window.localStorage.setItem("maarifabooks-saved", JSON.stringify(next)); } catch {}
      return next;
    });
  }

  function resetFilters() {
    setSearch("");
    setCategory("all");
    setPriceFilter("all");
    setSortBy("newest");
  }

  return (
    <main className="reference-home">
      <section id="mwanzo" className="ref-hero">
        <div className="ref-container">
          <form className="ref-searchbar" onSubmit={(event) => { event.preventDefault(); document.getElementById("maktaba")?.scrollIntoView({ behavior: "smooth" }); }}>
            <label className="ref-search-field">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
              <span className="sr-only">Tafuta kitabu au mwandishi</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tafuta kitabu au mwandishi..." />
            </label>
            <button className="ref-button ref-button-primary" type="submit">Chunguza Vitabu</button>
            <button className="ref-button ref-button-light" type="button" onClick={() => setSavedOpen(true)}>Maktaba Yangu <span className="ref-count">{savedIds.length}</span></button>
          </form>

          <div className="ref-slider">
            {activeBook ? (
              <>
                <Link href={`/kitabu/${activeBook.id}`} className="ref-slide-image" aria-label={`Angalia ${activeBook.title}`}>
                  {activeBook.cover_url ? <img src={activeBook.cover_url} alt={`Jalada la ${activeBook.title}`} /> : <div className="ref-cover-fallback"><span>MAARIFABOOKS</span><strong>{activeBook.title}</strong></div>}
                  <div className="ref-slide-shade" />
                  <div className="ref-slide-tags"><span>{activeBook.format}</span><span className={activeBook.price_tzs <= 0 ? "is-free" : "is-paid"}>{money(activeBook.price_tzs)}</span></div>
                  <div className="ref-slide-caption"><small>MAKTABA YA MAARIFABOOKS</small><h1>{activeBook.title}</h1><p>{activeBook.author_name || "Mwandishi hajatajwa"}</p></div>
                </Link>
                <div className="ref-slide-card">
                  <div className="ref-slide-details">
                    {activeBook.cover_url ? <img src={activeBook.cover_url} alt="" /> : <div className="ref-mini-cover">MB</div>}
                    <div><small>Kitabu kilichochaguliwa · {activeBook.category || "Maktaba"}</small><strong>{activeBook.title}</strong><span>{activeBook.author_name || "Mwandishi hajatajwa"} · {money(activeBook.price_tzs)}</span></div>
                  </div>
                  <Link href={`/kitabu/${activeBook.id}`} className="ref-button ref-button-primary">Soma Sasa</Link>
                  <div className="ref-slider-controls">
                    <div className="ref-dots">{featured.map((book, index) => <button key={book.id} aria-label={`Slaidi ${index + 1}`} className={index === slide ? "active" : ""} onClick={() => setSlide(index)} />)}</div>
                    <div className="ref-arrows"><button aria-label="Kitabu kilichopita" onClick={() => setSlide((slide - 1 + featured.length) % featured.length)}>‹</button><button aria-label="Kitabu kinachofuata" onClick={() => setSlide((slide + 1) % featured.length)}>›</button></div>
                  </div>
                </div>
              </>
            ) : (
              <div className="ref-no-books"><span>MAARIFABOOKS</span><h1>Soma · Jifunze · Endelea</h1><p>Vitabu vitaonekana hapa baada ya kuidhinishwa na msimamizi.</p><Link href="/wauzaji" className="ref-button ref-button-primary">Jiunge kama mwandishi</Link></div>
            )}
          </div>
        </div>
        <div className="ref-highlights">
          <div className="ref-container ref-highlight-grid">
            <div><span className="ref-highlight-icon">▤</span><div><strong>{books.length}</strong><b>Vitabu Maktabani</b><small>Vitabu vilivyoidhinishwa</small></div></div>
            <div><span className="ref-highlight-icon terracotta">PDF</span><div><strong>{formatsCount}</strong><b>Aina za Vitabu</b><small>Miundo inayopatikana</small></div></div>
            <div><span className="ref-highlight-icon">✓</span><div><strong>{freeCount}</strong><b>Vitabu vya Bure</b><small>Soma bila malipo</small></div></div>
            <div><span className="ref-highlight-icon terracotta">WA</span><div><strong>WhatsApp</strong><b>Malipo kwa Muuzaji</b><small>Mawasiliano ya moja kwa moja</small></div></div>
          </div>
        </div>
      </section>

      <section id="maktaba" className="ref-library ref-container">
        <div className="ref-section-heading"><div><p className="ref-eyebrow">MAKTABA YETU</p><h2>Vitabu vipya</h2></div><p>Inaonyesha vitabu {filteredBooks.length} kati ya {books.length}</p></div>
        <div className="ref-filter-row">
          <div className="ref-category-pills" aria-label="Chuja kwa kategoria">
            <button className={category === "all" ? "active" : ""} onClick={() => setCategory("all")}>Vyote</button>
            {categories.map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
          <div className="ref-filter-tools">
            <div className="ref-price-pills"><button className={priceFilter === "all" ? "active" : ""} onClick={() => setPriceFilter("all")}>Zote</button><button className={priceFilter === "free" ? "active" : ""} onClick={() => setPriceFilter("free")}>Bure Tu</button><button className={priceFilter === "paid" ? "active" : ""} onClick={() => setPriceFilter("paid")}>Zinazolipiwa</button></div>
            <label className="ref-sort"><span className="sr-only">Panga vitabu</span><select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="newest">Panga: Vipya Zaidi</option><option value="price-asc">Bei: Chini kwenda Juu</option><option value="title-asc">Jina: A – Z</option></select></label>
          </div>
        </div>
        {filteredBooks.length ? (
          <div className="ref-book-grid">
            {filteredBooks.map((book) => (
              <article className="ref-book-card" key={book.id}>
                <Link href={`/kitabu/${book.id}`} className="ref-book-link">
                  <div className="ref-book-cover-wrap">{book.cover_url ? <img className="ref-book-cover" src={book.cover_url} alt={`Jalada la ${book.title}`} loading="lazy" /> : <div className="ref-book-cover ref-cover-fallback"><span>MAARIFABOOKS</span><strong>{book.title}</strong><small>{book.author_name || "Mwandishi"}</small></div>}</div>
                  <div className="ref-book-info"><span className="ref-book-format">{book.format}</span><h3>{book.title}</h3><p>{book.author_name || "Mwandishi hajatajwa"}</p><div className="ref-book-meta"><strong>{money(book.price_tzs)}</strong><span>Angalia kitabu →</span></div></div>
                </Link>
                <button className={savedIds.includes(book.id) ? "ref-save saved" : "ref-save"} onClick={() => toggleSaved(book.id)} aria-label={savedIds.includes(book.id) ? "Ondoa kwenye Maktaba Yangu" : "Hifadhi kwenye Maktaba Yangu"}>{savedIds.includes(book.id) ? "♥" : "♡"}</button>
              </article>
            ))}
          </div>
        ) : (
          <div className="ref-empty"><strong>Hakuna kitabu kilichopatikana</strong><p>Jaribu kubadilisha neno la utafutaji au vichujio vya kategoria na bei.</p><button onClick={resetFilters}>Onyesha Vitabu Vyote</button></div>
        )}
      </section>

      <section id="waandishi" className="ref-sellers">
        <div className="ref-container ref-seller-layout">
          <div className="ref-seller-copy"><p className="ref-eyebrow">KWA WAANDISHI NA WACHAPISHAJI</p><h2>Kitabu chako kinaweza kuwafikia wasomaji wengi zaidi.</h2><p>Omba kujiunga kama muuzaji. Chagua kuweka kitabu bure au kwa bei yako. Mteja hulipa moja kwa moja kwako kupitia WhatsApp. Kwa sasa muuzaji anapata 100% ya mauzo yake.</p><div className="ref-seller-actions"><Link href="/wauzaji" className="ref-button ref-button-gold">Anza kuuza vitabu →</Link><Link href="/wauzaji" className="ref-button ref-button-outline">Ukurasa wa Wauzaji</Link></div></div>
          <div className="ref-steps"><article><span>1</span><h3>Wasilisha Ombi</h3><p>Ingia au jisajili kisha wasilisha ombi la kufungua duka la muuzaji.</p></article><article><span>2</span><h3>Ukaguzi & Bei</h3><p>Timu hukagua taarifa zako; weka kitabu bure au kwa bei yako ya TSh.</p></article><article><span>3</span><h3>100% ya Mauzo</h3><p>Mteja hulipa moja kwa moja WhatsApp, kisha unamtumia coupon ya kufungua kitabu.</p></article></div>
        </div>
      </section>

      <section id="maswali" className="ref-faq ref-container">
        <div className="ref-faq-heading"><p className="ref-eyebrow">MSAADA WA HARAKA</p><h2>Maswali Yanayoulizwa Mara kwa Mara</h2></div>
        <div className="ref-faq-list">{faqs.map((faq, index) => <article key={faq.q} className="ref-faq-item"><button aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)}><span>{faq.q}</span><strong>{openFaq === index ? "−" : "+"}</strong></button>{openFaq === index && <p>{faq.a}</p>}</article>)}</div>
      </section>

      <footer className="ref-footer"><div className="ref-container"><p>MaarifaBooks by <a href="https://lumbwadigital.vercel.app" target="_blank" rel="noreferrer">lumbwadigital</a></p><nav><Link href="/">Tovuti Halisi</Link><a href="#maktaba">Vitabu</a><a href="#waandishi">Wauzaji</a><Link href="/dashboard/jihudumie">Jihudumie</Link></nav></div></footer>

      {savedOpen && <div className="ref-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSavedOpen(false); }}><section className="ref-saved-drawer" role="dialog" aria-modal="true" aria-label="Maktaba Yangu"><div className="ref-drawer-heading"><div><p className="ref-eyebrow">VITABU ULIVYOHIFADHI</p><h2>Maktaba Yangu</h2></div><button onClick={() => setSavedOpen(false)} aria-label="Funga">×</button></div>{savedBooks.length ? <>{savedBooks.map((book) => <div className="ref-saved-row" key={book.id}>{book.cover_url ? <img src={book.cover_url} alt="" /> : <div className="ref-mini-cover">MB</div>}<div><strong>{book.title}</strong><span>{money(book.price_tzs)}</span><Link href={`/kitabu/${book.id}`}>Angalia kitabu</Link></div><button onClick={() => toggleSaved(book.id)} aria-label="Ondoa kitabu">×</button></div>)}<button className="ref-clear-saved" onClick={() => { setSavedIds([]); try { window.localStorage.removeItem("maarifabooks-saved"); } catch {} }}>Safisha orodha</button></> : <p className="ref-no-saved">Bado hujahifadhi kitabu. Bonyeza alama ya moyo kwenye kitabu unachopenda.</p>}</section></div>}
    </main>
  );
}
