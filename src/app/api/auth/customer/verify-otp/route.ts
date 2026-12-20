import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { verifyOtp } from "@/lib/otp";
import { createSession } from "@/lib/session";\nimport { normalizeTanzanianPhone } from "@/lib/phone";

const bodySchema = z.object({
  phone: z.string().trim().regex(/^\+?[0-9]{9,15}$/),
  code: z.string().regex(/^[0-9]{6}$/),
  fullName: z.string().trim().min(2).max(100).optional()
});

export async function POST(request: NextRequest) {
  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Taarifa ulizoingiza si sahihi." }, { status: 400 });
    const { code, fullName } = parsed.data;\n    const phone = normalizeTanzanianPhone(parsed.data.phone);\n    if (!phone) return NextResponse.json({ error: "Weka namba ya Tanzania kwa mfano 0712345678 au +255712345678." }, { status: 400 });
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("begin");
      const challenge = await client.query(
        "select id, code_hash, attempts from otp_challenges where phone=$1 and purpose='customer_login' and consumed_at is null and expires_at > now() order by created_at desc limit 1 for update",
        [phone]
      );
      if (!challenge.rowCount || challenge.rows[0].attempts >= 5 ||
          !verifyOtp(phone, code, challenge.rows[0].code_hash)) {
        if (challenge.rowCount) await client.query("update otp_challenges set attempts=attempts+1 where id=$1", [challenge.rows[0].id]);
        await client.query("commit");
        return NextResponse.json({ error: "Msimbo si sahihi au muda wake umeisha." }, { status: 400 });
      }

      await client.query("update otp_challenges set consumed_at=now() where id=$1", [challenge.rows[0].id]);
      const account = await client.query(
        `insert into accounts(role,full_name,phone,phone_verified_at)
         values('customer',$2,$1,now())
         on conflict(phone) do update set phone_verified_at=now(), updated_at=now()
         where accounts.role='customer'
         returning id, role`,
        [phone, fullName || "Msomaji"]
      );
      if (!account.rowCount) {
        await client.query("rollback");
        return NextResponse.json({ error: "Namba hii haiwezi kutumika kwa akaunti ya msomaji." }, { status: 409 });
      }
      await client.query("commit");
      await createSession({ id: account.rows[0].id, role: "customer" });
      return NextResponse.json({ ok: true, redirectTo: "/" });
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  } catch {
    return NextResponse.json({ error: "Imeshindikana kuthibitisha msimbo kwa sasa." }, { status: 503 });
  }
}
