import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/session";
import { getPool } from "@/lib/db";

export default async function SellerDashboard() {
  const session = await readSession();
  if (!session || session.role !== "seller") redirect("/");
  let seller: {full_name:string;seller_status:string} | null = null;
  let bookCount = 0;
  let error = "";
  try {
    const pool = getPool();
    const account = await pool.query("select full_name,seller_status from accounts where id=$1 and role='seller'",[session.id]);
    seller = account.rows[0] || null;
    const books = await pool.query("select count(*)::int as total from books where seller_id=$1",[session.id]);
    bookCount = books.rows[0]?.total || 0;
  } catch {
    error = "Database haijaunganishwa bado. Taarifa za akaunti hazijapakiwa.";
  }
  if (!seller && !error) redirect("/");
  return <main className="seller-dashboard">
    <header><Link href="/" className="admin-wordmark">Maarifa<strong>Books</strong></Link><div><span>Dashibodi ya muuzaji</span><form action="/api/auth/logout" method="post"><button type="submit">Toka</button></form></div></header>
    <section className="seller-dashboard-content">
      <p className="admin-eyebrow">AKAUNTI YA MUUZAJI</p>
      <h1>Karibu{seller?.full_name ? `, ${seller.full_name}` : ""}</h1>
      {error&&<div className="auth-message">{error}</div>}
      {seller&&<div className="seller-status-card"><span>Hali ya akaunti</span><strong>{seller.seller_status==="approved"?"Imeidhinishwa":seller.seller_status==="pending"?"Inasubiri idhini":seller.seller_status==="rejected"?"Ombi limekataliwa":"Imesimamishwa"}</strong><p>{seller.seller_status==="pending"?"Timu ya MaarifaBooks inakagua ombi lako. Utapokea taarifa baada ya uamuzi.":seller.seller_status==="approved"?"Akaunti yako iko tayari kwa hatua zinazofuata.": "Wasiliana na huduma kwa wateja kwa maelezo zaidi."}</p></div>}
      <div className="seller-stat-grid"><article><span>Vitabu vyako</span><strong>{bookCount}</strong></article><article><span>Muundo wa malipo</span><strong>Moja kwa moja</strong></article></div>
      <div className="seller-next-step"><h2>Usimamizi wa vitabu</h2><p>Sehemu ya kuongeza na kusimamia vitabu itafunguliwa baada ya kukamilisha hifadhi salama ya PDF/EPUB.</p></div>
    </section>
  </main>;
}
