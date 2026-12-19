import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";

const schema = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().trim().regex(/^\+?[0-9]{9,15}$/)
});

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Jina au namba ya simu si sahihi." }, { status: 400 });
  try {
    const pool = getPool();
    const book = await pool.query("select id,access_type,status from books where id=$1",[id]);
    if (!book.rowCount || book.rows[0].status !== "published") return NextResponse.json({ error: "Kitabu hakipatikani." }, { status: 404 });
    if (book.rows[0].access_type === "free") return NextResponse.json({ error: "Kitabu hiki ni bure; hakihitaji ombi la coupon." }, { status: 400 });
    const recent = await pool.query(
      "select count(*)::int as total from coupon_requests where customer_phone=$1 and created_at > now() - interval '1 hour'",
      [parsed.data.customerPhone]
    );
    if (recent.rows[0].total >= 5) return NextResponse.json({ error: "Umefanya maombi mengi. Jaribu tena baadaye." }, { status: 429 });
    const result = await pool.query(
      "insert into coupon_requests(book_id,customer_name,customer_phone) values($1,$2,$3) returning id,created_at",
      [id,parsed.data.customerName,parsed.data.customerPhone]
    );
    return NextResponse.json({ ok:true, request:result.rows[0], message:"Ombi lako limetumwa kwa muuzaji. Subiri uthibitisho wa malipo na coupon." },{status:201});
  } catch {
    return NextResponse.json({ error:"Ombi halijatumwa. Jaribu tena baadaye." },{status:503});
  }
}
