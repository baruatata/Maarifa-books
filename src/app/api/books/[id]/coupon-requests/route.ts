import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";

const schema = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().trim().regex(/^\+?[0-9]{9,15}$/),
  paymentReference: z.string().trim().min(5).max(80)
});

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Jina au namba ya simu si sahihi." }, { status: 400 });
  }

  const client = await getPool().connect();
  try {
    await client.query("begin");

    // Serialize requests per phone so simultaneous submissions cannot bypass the hourly limit.
    await client.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      ["coupon-request:" + parsed.data.customerPhone]
    );

    const book = await client.query(
      "select id,access_type,status from books where id=$1",
      [id]
    );
    if (!book.rowCount || book.rows[0].status !== "published") {
      await client.query("rollback");
      return NextResponse.json({ error: "Kitabu hakipatikani." }, { status: 404 });
    }
    if (book.rows[0].access_type === "free") {
      await client.query("rollback");
      return NextResponse.json({ error: "Kitabu hiki ni bure; hakihitaji ombi la coupon." }, { status: 400 });
    }

    const recent = await client.query(
      `select count(*)::int as total
       from coupon_requests
       where customer_phone=$1 and created_at > now() - interval '1 hour'`,
      [parsed.data.customerPhone]
    );
    if (recent.rows[0].total >= 5) {
      await client.query("rollback");
      return NextResponse.json(
        { error: "Umefanya maombi mengi. Jaribu tena baadaye." },
        { status: 429 }
      );
    }

    const result = await client.query(
      "insert into coupon_requests(book_id,customer_name,customer_phone,payment_reference) values($1,$2,$3,$4) returning id,created_at",
      [id, parsed.data.customerName, parsed.data.customerPhone, parsed.data.paymentReference]
    );
    await client.query("commit");
    return NextResponse.json({
      ok: true,
      request: result.rows[0],
      message: "Ombi lako na kumbukumbu ya muamala vimetumwa kwa muuzaji. Atakagua malipo kisha akutumie coupon."
    }, { status: 201 });
  } catch {
    await client.query("rollback");
    return NextResponse.json({ error: "Ombi halijatumwa. Jaribu tena baadaye." }, { status: 503 });
  } finally {
    client.release();
  }
}
