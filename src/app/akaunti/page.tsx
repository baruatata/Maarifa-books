import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/session";
import { getPool } from "@/lib/db";
import LibraryBooks, { type LibraryBook } from "./LibraryBooks";
import CustomerSupport from "./CustomerSupport";

type Account = { full_name: string; phone: string };
type RequestRow = { id: string; title: string; status: string; created_at: string };

export const dynamic = "force-dynamic";

export default async function CustomerAccountPage() {
  const session = await readSession();
  if (!session) redirect("/");
  if (session.role === "seller") redirect("/dashboard");
  if (session.role === "admin") redirect("/admin");

  const pool = getPool();
  const accountResult = await pool.query(
    "select full_name, phone from accounts where id=$1 and role='customer' limit 1",
    [session.id]
  );
  const account = accountResult.rows[0] as Account | undefined;
  if (!account) redirect("/");

  const [requestResult, libraryResult] = await Promise.all([
    pool.query(
      `select cr.id, b.title, cr.status, cr.created_at
       from coupon_requests cr
       join books b on b.id=cr.book_id
       where cr.customer_phone=$1
       order by cr.created_at desc
       limit 10`,
      [account.phone]
    ),
    pool.query(
      `select b.id,b.title,b.author_name,b.category,b.access_type,b.price_tzs,
              case when b.cover_image_key is not null then '/api/books/' || b.id::text || '/cover' else null end as cover_image_url
       from books b
       where b.status='published' and b.full_file_key is not null and (
         b.access_type='free'
         or exists (
           select 1 from book_coupons c
           where c.book_id=b.id and c.customer_phone=$1 and c.status='redeemed'
         )
       )
       order by b.published_at desc nulls last, b.created_at desc
       limit 100`,
      [account.phone]
    )
  ]);
  const requests = requestResult.rows as RequestRow[];
  const libraryBooks = libraryResult.rows as LibraryBook[];

  return <main className="seller-dashboard customer-account-page">
    <header>
      <Link href="/" className="admin-wordmark">Maarifa<strong>Books</strong></Link>
      <div><span>Dashibodi ya msomaji</span><form action="/api/auth/logout" method="post"><button type="submit">Toka</button></form></div>
    </header>
    <section className="seller-dashboard-content">
      <p className="admin-eyebrow">AKAUNTI YA MSOMAJI</p>
      <h1>Karibu, {account.full_name}</h1>
      <div className="seller-status-card">
        <span>Akaunti yako</span><strong>Imethibitishwa</strong>
        <p>Namba ya simu: {account.phone}. Umeingia salama kwenye MaarifaBooks.</p>
      </div>
      <div className="seller-stat-grid">
        <article><span>Vitabu kwenye maktaba</span><strong>{libraryBooks.length}</strong></article>
        <article><span>Maombi ya coupon</span><strong>{requests.length}</strong></article>
      </div>
      <div className="seller-status-card customer-library-section">
        <div className="customer-library-heading"><div><p className="admin-eyebrow">MAKTABA YANGU</p><h2>Vitabu vyako</h2></div><span>{libraryBooks.length} vitabu</span></div>
        <LibraryBooks books={libraryBooks} />
      </div>
      <div className="seller-status-card">
        <h2>Maombi yako ya coupon</h2>
        {requests.length ? <div className="admin-table-wrap"><table><thead><tr><th>Kitabu</th><th>Hali</th><th>Tarehe</th></tr></thead><tbody>
          {requests.map(item => <tr key={item.id}><td>{item.title}</td><td>{item.status === "confirmed" ? "Imethibitishwa" : item.status === "cancelled" ? "Imefutwa" : "Inasubiri"}</td><td>{new Date(item.created_at).toLocaleDateString("sw-TZ")}</td></tr>)}
        </tbody></table></div> : <p>Bado hujafanya ombi la coupon. Tembelea maktaba kuchagua kitabu.</p>}
      </div>
      <CustomerSupport />
      <p><Link href="/" className="primary-btn">Rudi kwenye maktaba</Link></p>
    </section>
  </main>;
}
