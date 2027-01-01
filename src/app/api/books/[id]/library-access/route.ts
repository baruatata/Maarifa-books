import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";
import { createReaderGrant } from "@/lib/reader-grant";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await readSession();
  if (!session || session.role !== "customer") {
    return NextResponse.json({ error: "Ingia kwenye akaunti yako ya msomaji kwanza." }, { status: 401 });
  }

  try {
    const pool = getPool();
    const result = await pool.query(
      `select a.phone, b.access_type, b.full_file_key,
              exists (
                select 1 from book_coupons c
                where c.book_id=b.id and c.customer_phone=a.phone and c.status='redeemed'
              ) as coupon_redeemed
       from accounts a
       join books b on b.id=$2 and b.status='published'
       where a.id=$1 and a.role='customer'
       limit 1`,
      [session.id, id]
    );
    const access = result.rows[0];
    if (!access || !access.full_file_key || (access.access_type === "paid" && !access.coupon_redeemed)) {
      return NextResponse.json({ error: "Kitabu hiki hakipo kwenye Maktaba Yako. Thibitisha coupon kwanza." }, { status: 403 });
    }

    const grant = await createReaderGrant(id, access.phone);
    const response = NextResponse.json({ ok: true, redirectTo: `/soma/${id}` });
    response.cookies.set("maarifa_reader_" + id, grant, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/books/" + id + "/file",
      maxAge: 60 * 30
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Imeshindikana kufungua kitabu. Jaribu tena." }, { status: 503 });
  }
}
