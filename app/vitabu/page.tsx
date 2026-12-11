import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { createNeonDownloadUrls } from "@/lib/neon-storage";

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
  const supabase = await createClient();
  let query = supabase.from("books").select("id,title,author_name,format,price_tzs,cover_path").eq("status", "approved").order("created_at", { ascending: false }).limit(1000);
  if (q) query = query.or(`title.ilike.%${q}%,author_name.ilike.%${q}%`);
  const { data, error } = await query;
  if (error) console.error("[Maktaba] Failed to load approved books:", error.message);
  const books = (data ?? []) as Book[];
  const coverPaths = books.flatMap((book) => book.cover_path ? [book.cover_path] : []);
  const signedCovers = coverPaths.length ? await createNeonDownloadUrls(coverPaths, 86400) : [];
  const covers = new Map(signedCovers.flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : []));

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
            <div className="ref-empty"><h3>{q ? "Hakuna kitabu kilichopatikana" : "Bado hakuna vitabu vilivyoidhinishwa"}</h3><p>{q ? "Jaribu jina jingine la kitabu au mwandishi." : "Vitabu vitaonekana hapa baada ya kuidhinishwa."}</p></div>
          ) : (
            <div className="ref-shelf">
              {books.map((book, index) => (
                <Link className="ref-book" href={`/kitabu/${book.id}`} key={book.id}>
                  <div className="ref-cover" style={{ backgroundColor: ["#0F766E", "#9A3412", "#1E3A8A", "#6B21A8", "#166534", "#92400E", "#9D174D", "#334155"][index % 8] }}>
                    {book.cover_path && covers.get(book.cover_path) ? <Image src={covers.get(book.cover_path)!} alt={`Jalada la ${book.title}`} fill sizes="(max-width: 600px) 44vw, (max-width: 900px) 28vw, 220px" priority={index === 0} /> : <><i className="ref-format">{book.format.toUpperCase()}</i><span className="ref-initial">{book.title.trim().charAt(0).toUpperCase()}</span></>}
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
