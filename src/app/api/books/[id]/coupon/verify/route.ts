import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getPool } from "@/lib/db";

const schema = z.object({
  customerPhone: z.string().trim().regex(/^\\+?[0-9]{9,15}$/),
  couponCode: z.string().trim().regex(/^[0-9]{6}$/)
});

function digest(phone: string, code: string) {
  const secret = process.env.OTP_SECRET || process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("COUPON_SECRET_NOT_CONFIGURED");
  return createHmac("sha256", secret).update(phone + ":" + code).digest();
}

export async function POST(request: NextRequest, context: { params: { id: string } }) {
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
    const result = await client.query(
      `select id, code_hash, expires_at
       from book_coupons
       where book_id=$1 and customer_phone=$2 and status='active'
       for update`,
      [context.params.id, parsed.data.customerPhone]
    );

    const coupon = result.rows.find((row: { code_hash: string }) => {
      const stored = Buffer.from(row.code_hash, "hex");
      return stored.length === candidate.length && timingSafeEqual(stored, candidate);
    });

    if (!coupon) {
      await client.query("rollback");
      return NextResponse.json({ error: "Coupon si sahihi, imeisha muda au tayari imetumika." }, { status: 404 });
    }
    if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
      await client.query("update book_coupons set status='expired' where id=$1", [coupon.id]);
      await client.query("commit");
      return NextResponse.json({ error: "Muda wa coupon hii umeisha." }, { status: 410 });
    }

    await client.query(
      "update book_coupons set status='redeemed',redeemed_at=now() where id=$1 and status='active'",
      [coupon.id]
    );
    await client.query("commit");
    return NextResponse.json({
      ok: true,
      message: "Coupon imethibitishwa. Unaweza kuendelea kusoma kitabu."
    });
  } catch {
    await client.query("rollback");
    return NextResponse.json({ error: "Imeshindikana kuthibitisha coupon. Jaribu tena." }, { status: 503 });
  } finally {
    client.release();
  }
}
