import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { createOtp } from "@/lib/otp";
import { sendSms } from "@/lib/sms";
import { normalizeTanzanianPhone } from "@/lib/phone";

export const runtime = "nodejs";
const schema = z.object({ role: z.enum(["admin", "seller"]), phone: z.string().trim().min(9).max(20) });
const genericMessage = "Ikiwa namba hii imesajiliwa kwenye akaunti husika, utapokea OTP kwa SMS.";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return NextResponse.json({ error: "Ombi halijaruhusiwa." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Chagua aina ya akaunti na weka namba sahihi." }, { status: 400 });
  const phone = normalizeTanzanianPhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Weka namba ya Tanzania, mfano 0712345678." }, { status: 400 });
  const pool = getPool();
  const client = await pool.connect();
  let challengeId: string | null = null;
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", ["password-reset:" + parsed.data.role + ":" + phone]);
    const account = await client.query("select id from accounts where role=$1 and phone=$2 limit 1", [parsed.data.role, phone]);
    if (!account.rowCount) {
      await client.query("commit");
      return NextResponse.json({ ok: true, message: genericMessage });
    }
    const recent = await client.query("select count(*)::int total from otp_challenges where phone=$1 and purpose='password_reset' and created_at>now()-interval '15 minutes'", [phone]);
    if (recent.rows[0].total >= 3) {
      await client.query("rollback");
      return NextResponse.json({ error: "Umeomba OTP mara nyingi. Subiri dakika 15 kisha ujaribu tena." }, { status: 429 });
    }
    const { code, digest } = createOtp(phone);
    const inserted = await client.query("insert into otp_challenges(phone,purpose,code_hash,expires_at) values($1,'password_reset',$2,now()+interval '5 minutes') returning id", [phone, digest]);
    challengeId = inserted.rows[0].id;
    await client.query("commit");
    const delivered = await sendSms(phone, `Msimbo wa kubadilisha nenosiri la MaarifaBooks ni ${code}. Utatumika kwa dakika 5. Usimpe mtu yeyote.`);
    if (!delivered) {
      await pool.query("update otp_challenges set consumed_at=now() where id=$1 and consumed_at is null", [challengeId]);
      return NextResponse.json({ error: "SMS haikutumwa. Hakikisha huduma ya SMS ipo na ujaribu tena." }, { status: 503 });
    }
    return NextResponse.json({ ok: true, message: "OTP imetumwa kwa SMS. Itumie ndani ya dakika 5." });
  } catch {
    await client.query("rollback").catch(() => undefined);
    if (challengeId) await pool.query("update otp_challenges set consumed_at=now() where id=$1 and consumed_at is null", [challengeId]).catch(() => undefined);
    return NextResponse.json({ error: "Huduma haipatikani kwa sasa." }, { status: 503 });
  } finally { client.release(); }
}
