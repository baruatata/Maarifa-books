import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { hash } from "bcryptjs";
import { z } from "zod";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(16).max(128)
});

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const expectedOrigin = process.env.NEXT_PUBLIC_APP_URL;
  const origin = request.headers.get("origin");
  if (!expectedOrigin || !origin || origin !== expectedOrigin) {
    return NextResponse.json({ error: "Ombi hili halijaruhusiwa." }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Weka email sahihi na nenosiri lenye angalau herufi 16." }, { status: 400 });
  }

  const expectedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD;
  const email = parsed.data.email.toLowerCase();

  if (!expectedEmail || !expectedPassword || email !== expectedEmail || !safeEqual(parsed.data.password, expectedPassword)) {
    return NextResponse.json({ error: "Taarifa hazilingani na usanidi wa Admin." }, { status: 401 });
  }

  const client = await getPool().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext('maarifabooks-first-admin'))");
    const existing = await client.query("select id from accounts where role='admin' limit 1");
    if (existing.rowCount) {
      await client.query("rollback");
      return NextResponse.json({ error: "Admin tayari ameundwa. Usanidi huu umefungwa." }, { status: 409 });
    }

    const passwordHash = await hash(parsed.data.password, 12);
    await client.query(
      "insert into accounts(role,full_name,email,password_hash,email_verified_at) values('admin',$1,$2,$3,now())",
      ["MaarifaBooks Admin", expectedEmail, passwordHash]
    );
    await client.query("commit");
    return NextResponse.json({ ok: true, message: "Akaunti ya Admin imeundwa. Ondoa ADMIN_EMAIL na ADMIN_PASSWORD kwenye Vercel Preview sasa." });
  } catch {
    await client.query("rollback");
    return NextResponse.json({ error: "Imeshindikana kuunda Admin. Jaribu tena." }, { status: 503 });
  } finally {
    client.release();
  }
}
