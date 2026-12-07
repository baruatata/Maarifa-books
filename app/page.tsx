import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { LanguageText } from "@/components/language-provider";

type Book = { id: string; title: string; author_name: string | null; format: string; price_tzs: number; cover_path: string | null; category: string | null };
type HomeProps = { searchParams: Promise<{ q?: string; category?: string }> };

const categories = ["Maendeleo binafsi", "Biashara", "Elimu"];

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[%,()]/g, "").slice(0, 80);
  const category = (params.category ?? "").trim().slice(0, 80);
  const supabase = await createClient();
  let query = supabase.from("books").select("id,title,author_name,format,price_tzs,cover_path,category").eq("status", "approved").order("created_at", { ascending: false }).limit(24);
  if (q) query = query.or(`title.ilike.%${q}%,author_name.ilike.%${q}%`);
  if (category) query = query.eq("category", category);
  const { data } = await query;
  const { data: { user } } = await supabase.auth.getUser();
  const { data: notifications } = user
    ? await supabase.from("account_notifications").select("id,title,message,link_url,read_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(5)
    : { data: [] };
  const unreadCount = (notifications ?? []).filter((item) => !item.read_at).length;
  const books = (data ?? []) as Book[];
  const coverPaths = books.flatMap((book) => book.cover_path ? [book.cover_path] : []);
  const { data: signedCovers } = coverPaths.length
    ? await supabase.storage.from("book-files").createSignedUrls(coverPaths, 86400)
    : { data: [] };
  const covers = new Map((signedCovers ?? []).flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : []));

  const categoryHref = (item: string) => `/?category=${encodeURIComponent(item)}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const searchHref = q ? `/?q=${encodeURIComponent(q)}` : "/";

  return (
    <main className="ref-home">
      <div className="ref-bar">
        <div className="ref-wrap ref-top">
          <Link className="ref-logo" href="/">MaarifaBooks<span>.</span></Link>
          <form className="ref-search" action="/" method="get" role="search">
            <input type="search" name="q" defaultValue={q} placeholder="Tafuta kitabu au mwandishi" aria-label="Tafuta kitabu au mwandishi" />
            <button type="submit" aria-label="Tafuta">Tafuta</button>
          </form>
          {user && <details className="notification-menu">
            <summary className="notification-bell" aria-label={"Arifa " + unreadCount}>
              <span aria-hidden="true">🔔</span>{unreadCount > 0 && <b>{unreadCount > 9 ? "9+" : unreadCount}</b>}
            </summary>
            <div className="notification-panel">
              <strong>Arifa zako</strong>
              {(notifications ?? []).length === 0 ? <p>Huna arifa mpya.</p> : (notifications ?? []).map((item) => (
                <Link href={item.link_url || "/dashboard"} key={item.id} className={item.read_at ? "notification-item" : "notification-item unread"}>
                  <b>{item.title}</b><span>{item.message}</span>
                </Link>
              ))}
              <Link className="notification-all" href="/dashboard">Fungua dashibodi</Link>
            </div>
          </details>}
          <Link className="ref-top-link" href="/mafunzo">Muongozo</Link>
          {user ? <Link className="ref-top-link" href="/dashboard">Dashibodi</Link> : <Link className="ref-top-link" href="/ingia?next=%2Fdashboard%2Fjihudumie">Jihudumie</Link>}
          {!user && <Link className="ref-top-link" href="/ingia#jisajili">Jisajili</Link>}
        </div>
      </div>

      <div className="ref-wrap">
        <section className="ref-hero">
          <div>
            <Link className="ref-button" href="#vitabu">Tazama vitabu</Link>
            <Link className="ref-button ref-button-outline" href="/wauzaji">Anza kuuza vitabu</Link>
          </div>
        </section>

        <section className="ref-books" id="vitabu">
          <div className="ref-heading">
            <h2>{q || category ? <LanguageText sw="Matokeo ya utafutaji" en="Search results" /> : <LanguageText sw="Vitabu vipya" en="New books" />}</h2>
            <span>{books.length} vitabu</span>
          </div>
          {books.length === 0 ? (
            <div className="ref-empty">
              <h3>{q || category ? "Hakuna kitabu kilichopatikana" : "Maktaba bado haina vitabu vilivyoidhinishwa"}</h3>
              <p>{q || category ? "Jaribu kutafuta kwa jina jingine au ondoa kichujio." : "Vitabu vitaonekana hapa baada ya kuwasilishwa na kuidhinishwa."}</p>
              {(q || category) && <Link href="/">Tazama vitabu vyote</Link>}
            </div>
          ) : (
            <div className="ref-shelf">
              {books.map((book, index) => (
                <Link className="ref-book" href={`/kitabu/${book.id}`} key={book.id}>
                  <div className="ref-cover" style={{ backgroundColor: ["#0F766E", "#9A3412", "#1E3A8A", "#6B21A8", "#166534", "#92400E", "#9D174D", "#334155"][index % 8] }}>
                    {book.cover_path && covers.get(book.cover_path) ? (
                      <img src={covers.get(book.cover_path)!} alt={`Jalada la ${book.title}`} loading={index < 4 ? "eager" : "lazy"} />
                    ) : (
                      <><i className="ref-format">{book.format.toUpperCase()}</i><span className="ref-initial">{book.title.trim().charAt(0).toUpperCase()}</span></>
                    )}
                    {book.format === "audiobook" && <span className="ref-audiobook-badge">♫ AUDIOBOOK</span>}
                  </div>
                  <div className="ref-info">
                    <b>{book.title}</b>
                    <span className="ref-author">{book.author_name ?? "Mwandishi"}</span>
                    <em className={book.price_tzs > 0 ? "ref-paid" : "ref-free"}>{book.price_tzs > 0 ? `TSh ${new Intl.NumberFormat("sw-TZ").format(book.price_tzs)}` : "BURE"}</em>
                  </div>
                </Link>
              ))}
            </div>
          )}
          <div className="ref-more"><Link className="ref-button" href="/#vitabu">Tazama vitabu vyote</Link></div>
        </section>

        <section className="ref-seller">
          <div>
            <small>KWA WAANDISHI NA WACHAPISHAJI</small>
            <h2>Kitabu chako kinaweza kuwafikia wasomaji wengi zaidi.</h2>
            <p>Omba kujiunga kama muuzaji. Chagua kuweka kitabu bure au kwa bei yako. Mteja hulipa moja kwa moja kwako kupitia WhatsApp.</p>
          </div>
          <Link href="/wauzaji">Anza kuuza vitabu →</Link>
        </section>
      </div>

      <footer className="ref-footer">
        <div className="ref-wrap"><b>MaarifaBooks</b><span>MaarifaBooks by <a href="https://lumbwadigital.vercel.app">lumbwadigital</a></span></div>
      </footer>
      <nav className="ref-mobile-tabs" aria-label="Menyu ya chini">
        <Link className="on" href="/">Mwanzo</Link><Link href="/ingia?next=%2Fdashboard%2Fjihudumie">Jihudumie</Link><Link href="/mafunzo">Muongozo</Link><Link href="/ingia">Akaunti</Link>
      </nav>
    </main>
  );
}
