import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

export async function GET() {
  const session = await readSession();
  if (!session || session.role !== "seller") return NextResponse.json({ error:"Ingia kama muuzaji." },{status:401});
  try {
    const pool = getPool();
    const seller = await pool.query("select seller_status from accounts where id=$1 and role='seller'", [session.id]);
    if (seller.rows[0]?.seller_status !== "approved") {
      return NextResponse.json({ error: "Akaunti yako bado haijaidhinishwa au imesimamishwa." }, { status: 403 });
    }
    const result = await pool.query(
      `select r.id,r.customer_name,r.customer_phone,r.payment_reference,r.status,r.created_at,b.id as book_id,b.title
       from coupon_requests r join books b on b.id=r.book_id
       where b.seller_id=$1 order by r.created_at desc limit 100`,
      [session.id]
    );
    return NextResponse.json({ requests:result.rows });
  } catch {
    return NextResponse.json({error:"Maombi hayapatikani kwa sasa."},{status:503});
  }
}
