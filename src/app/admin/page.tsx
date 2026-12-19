import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/session";
import { getPool } from "@/lib/db";
import SellerActions from "./SellerActions";
import AdminBookReview from "./AdminBookReview";

export default async function AdminPage() {
  const session = await readSession();
  if (!session || session.role !== "admin") redirect("/admin/ingia");

  let sellers: Array<{id:string;full_name:string;email:string;phone:string;seller_status:string;created_at:string}> = [];
  let error = "";
  try {
    const result = await getPool().query(
      "select id,full_name,email,phone,seller_status,created_at from accounts where role='seller' order by created_at desc limit 100"
    );
    sellers = result.rows;
  } catch {
    error = "Database haijaunganishwa. Orodha ya wauzaji haiwezi kupakiwa.";
  }

  return <main className="admin-panel">
    <header><Link href="/" className="admin-wordmark">Maarifa<strong>Books</strong></Link><div><span>Paneli ya msimamizi</span><form action="/api/auth/logout" method="post"><button type="submit">Toka</button></form></div></header>
    <section className="admin-panel-content">
      <p className="admin-eyebrow">USIMAMIZI</p><h1>Maombi ya wauzaji</h1><p>Idhinisha akaunti kabla muuzaji hajaanza kuchapisha vitabu.</p>
      {error&&<div className="auth-message">{error}</div>}
      <div className="admin-seller-list">{sellers.map(seller=><article key={seller.id}>
        <div><strong>{seller.full_name}</strong><span>{seller.email} · {seller.phone}</span><small>{seller.seller_status}</small></div>
        <time>{new Date(seller.created_at).toLocaleDateString("sw-TZ")}</time><SellerActions id={seller.id} status={seller.seller_status}/>
      </article>)}
      {!error&&sellers.length===0&&<p>Hakuna maombi ya wauzaji kwa sasa.</p>}</div>
      <AdminBookReview />
    </section>
  </main>;
}
