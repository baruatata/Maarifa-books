import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { createOtp } from "@/lib/otp";
import { sendSms } from "@/lib/sms";\nimport { normalizeTanzanianPhone } from "@/lib/phone";

const bodySchema = z.object({ phone: z.string().trim().regex(/^\\+?[0-9]{9,15}$/) });

export async function POST(request: NextRequest) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Namba ya simu si sahihi." }, { status: 400 });
  }

  const phone = normalizeTanzanianPhone(parsed.data.phone);\n  if (!phone) return NextResponse.json({ error: "Weka namba ya Tanzania kwa mfano 0712345678 au +255712345678." }, { status: 400 });
  const pool = getPool();
  const client = await pool.connect();
  let challengeId: string | null = null;

  try {
    // Serialize requests for the same phone so simultaneous requests cannot bypass the limit.
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [phone]);
    const recent = await client.query(
      "select count(*)::int as total from otp_challenges where phone=$1 and created_at > now() - interval '15 minutes'",
      [phone]
    );
    if (recent.rows[0].total >= 3) {
      await client.query("rollback");
      return NextResponse.json({ error: "Umeomba misimbo mingi. Jaribu tena baada ya dakika 15." }, { status: 429 });
    }

    const { code, digest } = createOtp(phone);
    const inserted = await client.query(
      "insert into otp_challenges(phone,purpose,code_hash,expires_at) values($1,'customer_login',$2,now() + interval '5 minutes') returning id",
      [phone, digest]
    );
    challengeId = inserted.rows[0].id;
    await client.query("commit");

    const delivered = await sendSms(phone, `Msimbo wako wa MaarifaBooks ni ${code}. Utatumika kwa dakika 5.`);
    if (!delivered) {
      await pool.query("update otp_challenges set consumed_at=now() where id=$1 and consumed_at is null", [challengeId]);
      return NextResponse.json({ error: "Huduma ya SMS haijaunganishwa bado. Jaribu tena baadaye." }, { status: 503 });
    }

    return NextResponse.json({ ok: true, message: "Msimbo umetumwa kwa SMS." });
  } catch {
    try { await client.query("rollback"); } catch { /* transaction may already be closed */ }
    if (challengeId) {
      try { await pool.query("update otp_challenges set consumed_at=now() where id=$1 and consumed_at is null", [challengeId]); } catch { /* keep original error */ }
    }
    return NextResponse.json({ error: "Huduma haipatikani kwa sasa." }, { status: 503 });
  } finally {
    client.release();
  }
}
