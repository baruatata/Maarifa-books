import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { createReaderGrant } from "@/lib/reader-grant";

const schema = z.object({
  customerPhone: z.string().trim().regex(/^\\+?[0-9]{9,15}$/),
  couponCode: z.string().trim().regex(/^[0-9]{6}$/)
});

function digest(phone: string, code: string) {
  const secret = process.env.OTP_SECRET || process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("COUPON_SECRET_NOT_CONFIGURED");
  return createHmac("sha256", secret).update(phone + ":" + code).digest();
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Weka namba ya simu na coupon sahihi ya tarakimu sita." }, { status: 400 });
  }

  let candidate: Buffer;
  try {
    candidate = digest(parsed.data.customerPhone, parsed.data.couponCode);
  } catch {
    return NextResponse.json({ error: "Huduma ya uthibitishaji haijawekwa tayari." }, { status: 503 });
  }

  const client = await getPool().connect();
  try {
    await client.query("begin");

    // Serialize attempts for this book/phone pair so parallel requests cannot bypass the limit.
    await client.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [id + ":" + parsed.data.customerPhone]
    );
    const attempts = await client.query(
      `select count(*)::int as total
       from coupon_verification_attempts
       where book_id=$1 and customer_phone=$2
         and created_at > now() - interval '15 minutes'`,
      [id, parsed.data.customerPhone]
    );
    if (attempts.rows[0].total >= 5) {
      await client.query("rollback");
      return NextResponse.json(
        { error: "Umejaribu mara nyingi. Subiri dakika 15 kisha ujaribu tena." },
        { status: 429 }
      );
    }

    // Count every verification attempt, including a successful one.
    await client.query(
      "insert into coupon_verification_attempts(book_id, customer_phone) values ($1,$2)",
      [id, parsed.data.customerPhone]
    );

    const result = await client.query(
      `select id, code_hash, expires_at
       from book_coupons
       where book_id=$1 and customer_phone=$2 and status='active'
       for update`,
      [id, parsed.data.customerPhone]
    );

    const coupon = result.rows.find((row: { code_hash: string }) => {
      const stored = Buffer.from(row.code_hash, "hex");
      return stored.length === candidate.length && timingSafeEqual(stored, candidate);
    });

    if (!coupon) {
      await client.query("commit");
      return NextResponse.json({ error: "Coupon si sahihi, imeisha muda au tayari imetumika." }, { status: 404 });
    }
    if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
      await client.query("update book_coupons set status='expired' where id=$1", [coupon.id]);
      await client.query("commit");
      return NextResponse.json({ error: "Muda wa coupon hii umeisha." }, { status: 410 });
    }

    const grant = await createReaderGrant(id, parsed.data.customerPhone);
    await client.query(
      "update book_coupons set status='redeemed',redeemed_at=now() where id=$1 and status='active'",
      [coupon.id]
    );
    await client.query("commit");
    const response = NextResponse.json({
      ok: true,
      message: "Coupon imethibitishwa. Unaweza kuanza kusoma kitabu."
    });
    response.cookies.set("maarifa_reader_" + id, grant, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/books/" + id + "/file",
      maxAge: 60 * 30
    });
    return response;
  } catch {
    await client.query("rollback");
    return NextResponse.json({ error: "Imeshindikana kuthibitisha coupon. Jaribu tena." }, { status: 503 });
  } finally {
    client.release();
  }
}
