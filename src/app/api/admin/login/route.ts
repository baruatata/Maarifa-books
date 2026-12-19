import { NextRequest, NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { createSession } from "@/lib/session";

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Taarifa za kuingia si sahihi." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  const client = await getPool().connect();
  let accountId: string | null = null;
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", ["password-login:admin:" + email]);
    const attempts = await client.query(
      "select count(*)::int as total from password_login_attempts where role='admin' and email=$1 and created_at > now() - interval '15 minutes'",
      [email]
    );
    if (attempts.rows[0].total >= 5) {
      await client.query("rollback");
      return NextResponse.json({ error: "Umejaribu kuingia mara nyingi. Subiri dakika 15." }, { status: 429 });
    }
    const result = await client.query(
      "select id,password_hash from accounts where email=$1 and role='admin' limit 1",
      [email]
    );
    const admin = result.rows[0];
    if (!admin?.password_hash || !(await compare(parsed.data.password, admin.password_hash))) {
      await client.query("insert into password_login_attempts(role,email) values('admin',$1)", [email]);
      await client.query("commit");
      return NextResponse.json({ error: "Taarifa za kuingia si sahihi." }, { status: 401 });
    }
    accountId = admin.id;
    await client.query("delete from password_login_attempts where role='admin' and email=$1", [email]);
    await client.query("commit");
  } catch {
    await client.query("rollback");
    return NextResponse.json({ error: "Huduma haipatikani kwa sasa." }, { status: 503 });
  } finally {
    client.release();
  }
  try {
    await createSession({ id: accountId!, role: "admin" });
    return NextResponse.json({ ok: true, redirectTo: "/admin" });
  } catch {
    return NextResponse.json({ error: "Imeshindikana kuanzisha kikao salama." }, { status: 503 });
  }
}
