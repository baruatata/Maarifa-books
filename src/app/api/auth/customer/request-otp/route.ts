import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { createOtp } from "@/lib/otp";
import { sendSms } from "@/lib/sms";

const bodySchema = z.object({ phone: z.string().trim().regex(/^\+?[0-9]{9,15}$/) });

export async function POST(request: NextRequest) {
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Namba ya simu si sahihi." }, { status: 400 });

    const phone = parsed.data.phone;
    const pool = getPool();
    const recent = await pool.query(
      "select count(*)::int as total from otp_challenges where phone = $1 and created_at > now() - interval '15 minutes'",
      [phone]
    );
    if (recent.rows[0].total >= 3) {
      return NextResponse.json({ error: "Umeomba misimbo mingi. Jaribu tena baada ya dakika 15." }, { status: 429 });
    }

    const { code, digest } = createOtp(phone);
    const delivered = await sendSms(phone, `Msimbo wako wa MaarifaBooks ni ${code}. Utatumika kwa dakika 5.`);
    if (!delivered) {
      return NextResponse.json({ error: "Huduma ya SMS haijaunganishwa bado. Jaribu tena baadaye." }, { status: 503 });
    }

    await pool.query(
      "insert into otp_challenges(phone,purpose,code_hash,expires_at) values($1,'customer_login',$2,now() + interval '5 minutes')",
      [phone, digest]
    );
    return NextResponse.json({ ok: true, message: "Msimbo umetumwa kwa SMS." });
  } catch {
    return NextResponse.json({ error: "Huduma haipatikani kwa sasa." }, { status: 503 });
  }
}
