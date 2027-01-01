import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { verifyOtp } from "@/lib/otp";
import { normalizeTanzanianPhone } from "@/lib/phone";

export const runtime = "nodejs";
const schema = z.object({
  role: z.enum(["admin", "seller"]),
  phone: z.string().trim().min(9).max(20),
  code: z.string().regex(/^[0-9]{6}$/),
  password: z.string().min(8).max(128)
});

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return NextResponse.json({ error: "Ombi halijaruhusiwa." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Hakikisha OTP ina tarakimu 6 na nenosiri lina angalau herufi 8." }, { status: 400 });
  const phone = normalizeTanzanianPhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Namba ya simu si sahihi." }, { status: 400 });
  const client = await getPool().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", ["password-reset:" + parsed.data.role + ":" + phone]);
    const account = await client.query("select id from accounts where role=$1 and phone=$2 limit 1 for update", [parsed.data.role, phone]);
    const challenge = await client.query("select id,code_hash,attempts from otp_challenges where phone=$1 and purpose='password_reset' and consumed_at is null and expires_at>now() order by created_at desc limit 1 for update", [phone]);
    if (!account.rowCount || !challenge.rowCount || challenge.rows[0].attempts >= 5 || !verifyOtp(phone, parsed.data.code, challenge.rows[0].code_hash)) {
      if (challenge.rowCount) await client.query("update otp_challenges set attempts=attempts+1 where id=$1", [challenge.rows[0].id]);
      await client.query("commit");
      return NextResponse.json({ error: "OTP si sahihi, muda wake umeisha au umefanya majaribio mengi." }, { status: 400 });
    }
    const passwordHash = await hash(parsed.data.password, 12);
    await client.query("update accounts set password_hash=$1,updated_at=now() where id=$2 and role=$3", [passwordHash, account.rows[0].id, parsed.data.role]);
    await client.query("update otp_challenges set consumed_at=now() where phone=$1 and purpose='password_reset' and consumed_at is null", [phone]);
    await client.query("insert into audit_events(actor_id,action,target_type,target_id,metadata) values($1,'password_reset','account',$2,jsonb_build_object('method','sms_otp'))", [account.rows[0].id, account.rows[0].id]);
    await client.query("commit");
    return NextResponse.json({ ok: true, message: "Nenosiri limebadilishwa. Sasa unaweza kuingia kwa nenosiri jipya." });
  } catch {
    await client.query("rollback").catch(() => undefined);
    return NextResponse.json({ error: "Imeshindikana kubadilisha nenosiri. Jaribu tena." }, { status: 503 });
  } finally { client.release(); }
}
