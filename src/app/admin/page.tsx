import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/session";
import { getPool } from "@/lib/db";
import AdminTabs from "./AdminTabs";

export default async function AdminPage() {
  const session = await readSession();
  if (!session || session.role !== "admin") redirect("/admin/ingia");

  let sellers: Array<{id:string;full_name:string;email:string;phone:string;seller_status:string;created_at:string}> = [];
  let customers: Array<{id:string;full_name:string;email:string;phone:string;created_at:string}> = [];
  let requests: Array<{id:string;customer_name:string;customer_phone:string;title:string;status:string;seller_note:string|null;created_at:string}> = [];
  let error = "";
  try {
    const pool = getPool();
    const [sellerResult, customerResult, requestResult] = await Promise.all([
      pool.query("select id,full_name,email,phone,seller_status,created_at from accounts where role='seller' order by created_at desc limit 100"),
      pool.query("select id,full_name,email,phone,created_at from accounts where role='customer' order by created_at desc limit 200"),
      pool.query(`select cr.id,cr.customer_name,cr.customer_phone,b.title,cr.status,cr.seller_note,cr.created_at
                  from coupon_requests cr join books b on b.id=cr.book_id
                  order by cr.created_at desc limit 200`)
    ]);
    sellers = sellerResult.rows;
    customers = customerResult.rows;
    requests = requestResult.rows;
  } catch {
    error = "Database haijaunganishwa. Baadhi ya taarifa za dashibodi haziwezi kupakiwa.";
  }

  return <main className="admin-panel">
    <header><Link href="/" className="admin-wordmark">Maarifa<strong>Books</strong></Link><div><span>Paneli ya msimamizi</span><Link className="admin-recovery-link" href="/admin/namba-simu">Namba ya SMS</Link><form action="/api/auth/logout" method="post"><button type="submit">Toka</button></form></div></header>
    <section className="admin-panel-content">
      <p className="admin-eyebrow">USIMAMIZI</p><h1>Dashibodi ya msimamizi</h1><p>Chagua sehemu unayotaka kusimamia.</p>
      <AdminTabs sellers={sellers} customers={customers} requests={requests} error={error}/>
    </section>
  </main>;
}
