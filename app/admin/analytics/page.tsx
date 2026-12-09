import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LanguageText } from "@/components/language-provider";

type BookRow = { id: string; title: string; price_tzs: number; status: string; created_at: string };
type CouponRow = { id: string; book_id: string; payment_status: string; created_at: string; payment_confirmed_at: string | null };
type RedeemedRow = { book_id: string; redeemed_at: string };

const money = (amount: number) => new Intl.NumberFormat("sw-TZ").format(amount);

export default async function AdminAnalyticsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/ingia");
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "admin") redirect("/dashboard?error=Huna+ruhusa+ya+admin");

  const [
    { count: buyers },
    { count: sellers },
    { count: admins },
    { data: books },
    { data: requests },
    { data: redeemed },
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "buyer"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "seller"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "admin"),
    supabase.from("books").select("id,title,price_tzs,status,created_at").order("created_at", { ascending: false }).limit(5000),
    supabase.from("book_coupon_requests").select("id,book_id,payment_status,created_at,payment_confirmed_at").order("created_at", { ascending: false }).limit(10000),
    supabase.from("book_access_codes").select("book_id,redeemed_at").not("redeemed_at", "is", null).order("redeemed_at", { ascending: false }).limit(10000),
  ]);

  const bookRows = (books ?? []) as BookRow[];
  const requestRows = (requests ?? []) as CouponRow[];
  const redeemedRows = (redeemed ?? []) as RedeemedRow[];
  const bookMap = new Map(bookRows.map(book => [book.id, book]));
  const paidRequests = requestRows.filter(request => request.payment_status === "received");
  const pendingRequests = requestRows.filter(request => request.payment_status !== "received");
  const confirmedRevenueEstimate = paidRequests.reduce((sum, request) => sum + Math.max(0, bookMap.get(request.book_id)?.price_tzs ?? 0), 0);
  const approvedBooks = bookRows.filter(book => book.status === "approved").length;
  const usageByBook = new Map<string, number>();
  for (const row of redeemedRows) usageByBook.set(row.book_id, (usageByBook.get(row.book_id) ?? 0) + 1);
  const popularBooks = [...usageByBook.entries()]
    .map(([id, uses]) => ({ id, title: bookMap.get(id)?.title ?? "Kitabu kisichopatikana", uses }))
    .sort((a, b) => b.uses - a.uses)
    .slice(0, 7);
  const maxUses = Math.max(1, ...popularBooks.map(book => book.uses));

  const monthLabels = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    return date;
  });
  const monthlySales = monthLabels.map(date => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const count = paidRequests.filter(request => {
      const created = new Date(request.payment_confirmed_at ?? request.created_at);
      return created.getFullYear() === year && created.getMonth() === month;
    }).length;
    return { label: date.toLocaleDateString("sw-TZ", { month: "short", year: "2-digit" }), count };
  });
  const maxMonthly = Math.max(1, ...monthlySales.map(month => month.count));

  return <main className="page" style={{ maxWidth: 1180 }}>
    <Link href="/admin" className="muted">← <LanguageText sw="Rudi kwenye Admin" en="Back to Admin"/></Link>
    <p className="eyebrow" style={{ marginTop: 18 }}>MAARIFABOOKS / ANALYTICS</p>
    <h1><LanguageText sw="Takwimu za MaarifaBooks" en="MaarifaBooks analytics"/></h1>
    <p className="muted"><LanguageText sw="Muhtasari wa wanachama, vitabu, maombi ya coupon na matumizi ya vitabu." en="An overview of members, books, coupon requests and book unlocks."/></p>

    <section className="admin-metric-grid" style={{ marginTop: 22 }}>
      <article className="admin-metric"><span className="metric-icon">♙</span><p>Wanunuzi</p><strong>{buyers ?? 0}</strong><small>Akaunti zenye role ya buyer</small></article>
      <article className="admin-metric"><span className="metric-icon">♧</span><p>Wauzaji</p><strong>{sellers ?? 0}</strong><small>Wasimamizi: {admins ?? 0}</small></article>
      <article className="admin-metric"><span className="metric-icon">▤</span><p>Vitabu vilivyoidhinishwa</p><strong>{approvedBooks}</strong><small>Jumla ya vitabu: {bookRows.length}</small></article>
      <article className="admin-metric"><span className="metric-icon">▣</span><p>Coupon zilizotumika</p><strong>{redeemedRows.length}</strong><small>Vitabu vilivyofunguliwa</small></article>
    </section>

    <section className="admin-content-grid" style={{ marginTop: 20 }}>
      <div className="admin-main-column">
        <section className="admin-panel">
          <div className="admin-panel-heading"><div><span className="admin-gold-kicker">MAOMBI YA COUPON</span><h2>Hali ya malipo</h2></div><span className="admin-count">{requestRows.length} maombi</span></div>
          <div className="admin-metric-grid">
            <article className="admin-metric"><p>Yaliyothibitishwa</p><strong>{paidRequests.length}</strong></article>
            <article className="admin-metric"><p>Yanayosubiri</p><strong>{pendingRequests.length}</strong></article>
            <article className="admin-metric"><p>Makadirio ya mauzo</p><strong style={{ fontSize: 24 }}>TSh {money(confirmedRevenueEstimate)}</strong><small>Bei ya vitabu kwenye maombi yaliyothibitishwa</small></article>
          </div>
          <p className="admin-description" style={{ marginTop: 14 }}>Makadirio haya yanatokana na bei ya kitabu na maombi yenye payment_status = received. Malipo hufanyika moja kwa moja kwa muuzaji; si mapato yaliyopokelewa na MaarifaBooks wala uthibitisho wa benki.</p>
        </section>

        <section className="admin-panel" style={{ marginTop: 18 }}>
          <div className="admin-panel-heading"><div><span className="admin-gold-kicker">VITABU VINAVYOTUMIKA</span><h2>Vitabu vinavyofunguliwa zaidi</h2></div></div>
          {popularBooks.length === 0 ? <p className="admin-empty">Bado hakuna coupon iliyotumika.</p> : <div style={{ display: "grid", gap: 16 }}>
            {popularBooks.map(book => <div key={book.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 6 }}><strong>{book.title}</strong><span className="admin-count">{book.uses}</span></div>
              <div style={{ height: 9, background: "var(--border,#e5e7eb)", borderRadius: 20, overflow: "hidden" }}><div style={{ width: (book.uses / maxUses * 100) + "%", height: "100%", background: "var(--gold,#b99548)", borderRadius: 20 }}/></div>
            </div>)}
          </div>}
        </section>
      </div>
      <aside className="admin-right-column">
        <section className="admin-quick-panel"><h3>Muhtasari wa miezi 6</h3><div style={{ display: "grid", gap: 13 }}>{monthlySales.map(month => <div key={month.label}><div className="admin-queue-row"><span>{month.label}</span><strong>{month.count} mauzo</strong></div><div style={{ height: 7, background: "var(--border,#e5e7eb)", borderRadius: 20, overflow: "hidden" }}><div style={{ width: (month.count / maxMonthly * 100) + "%", height: "100%", background: "var(--gold,#b99548)", borderRadius: 20 }}/></div></div>)}</div><p className="admin-description">Hesabu inatumia tarehe ya uthibitisho wa malipo; pale tarehe hiyo inapokosekana, hutumia tarehe ya ombi.</p></section>
        <section className="admin-quick-panel admin-note-panel"><span className="admin-gold-kicker">TAARIFA YA UCHAMBUZI</span><h3>Ziara na wasomaji</h3><p>Idadi halisi ya wageni na wasomaji haihesabiwi kwenye ukurasa huu bado. Vercel Analytics na PostHog zipo kwenye mradi, lakini zinahitaji kuunganishwa na dashibodi ya takwimu kabla ya kuonyesha idadi ya ziara hapa.</p></section>
        <Link className="btn btn-outline" href="/admin">Rudi kwenye Dashboard</Link>
      </aside>
    </section>
  </main>;
}
