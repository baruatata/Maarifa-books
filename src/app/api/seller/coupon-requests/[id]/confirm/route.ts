import { NextResponse } from "next/server";
import { randomInt, createHmac } from "node:crypto";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";
import { sendSms } from "@/lib/sms";

function couponDigest(phone: string, code: string) {
  const secret = process.env.OTP_SECRET || process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("COUPON_SECRET_NOT_CONFIGURED");
  return createHmac("sha256", secret).update(phone + ":" + code).digest("hex");
}

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await readSession();
  if (!session || session.role !== "seller") return NextResponse.json({ error: "Ingia kama muuzaji." }, { status: 401 });

  const client = await getPool().connect();
  let customerPhone = "";
  let bookTitle = "";
  let couponCode = "";
  try {
    await client.query("begin");
    const result = await client.query(
      `select r.id,r.book_id,r.customer_phone,r.status,b.title
       from coupon_requests r
       join books b on b.id=r.book_id
       join accounts a on a.id=b.seller_id
       where r.id=$1 and b.seller_id=$2 and a.role='seller' and a.seller_status='approved'
       for update of r`,
      [id, session.id]
    );
    const requestRow = result.rows[0];
    if (!requestRow) {
      await client.query("rollback");
      return NextResponse.json({ error: "Ombi halijapatikana." }, { status: 404 });
    }
    if (requestRow.status !== "pending") {
      await client.query("rollback");
      return NextResponse.json({ error: "Ombi hili limeshashughulikiwa." }, { status: 409 });
    }

    customerPhone = requestRow.customer_phone;
    bookTitle = requestRow.title;
    let inserted = false;
    for (let attempt = 0; attempt < 5 && !inserted; attempt++) {
      couponCode = String(randomInt(0, 1000000)).padStart(6, "0");
      const digest = couponDigest(customerPhone, couponCode);
      try {
        await client.query(
          "insert into book_coupons(request_id,book_id,customer_phone,code_hash) values($1,$2,$3,$4)",
          [requestRow.id, requestRow.book_id, customerPhone, digest]
        );
        inserted = true;
      } catch (error) {
        if (!(typeof error === "object" && error !== null && "code" in error && error.code === "23505")) throw error;
      }
    }
    if (!inserted) throw new Error("COUPON_GENERATION_FAILED");

    await client.query("update coupon_requests set status='confirmed',updated_at=now() where id=$1", [requestRow.id]);
    await client.query(
      "insert into audit_events(actor_id,action,target_type,target_id,metadata) values($1,'coupon_issued','coupon_request',$2,'{}'::jsonb)",
      [session.id, requestRow.id]
    );
    await client.query("commit");

    const smsSent = await sendSms(
      customerPhone,
      `MaarifaBooks: Ombi lako la "${bookTitle}" limeidhinishwa. Coupon yako ni ${couponCode}. Ingiza coupon hii kwenye MaarifaBooks kufungua kitabu.`
    );

    return NextResponse.json({
      ok: true,
      couponCode,
      smsSent,
      message: smsSent
        ? "Coupon imetengenezwa na kutumwa kwa mteja kupitia SMS."
        : "Coupon imetengenezwa, lakini SMS haikutumwa. Nakili coupon umtumie mteja mwenyewe."
    });
  } catch {
    await client.query("rollback");
    return NextResponse.json({ error: "Imeshindikana kutoa coupon." }, { status: 503 });
  } finally {
    client.release();
  }
}
