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
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Taarifa za kuingia si sahihi." }, { status: 400 });
    const result = await getPool().query(
      "select id, password_hash from accounts where email=$1 and role='admin' limit 1",
      [parsed.data.email.toLowerCase()]
    );
    const admin = result.rows[0];
    if (!admin?.password_hash || !(await compare(parsed.data.password, admin.password_hash))) {
      return NextResponse.json({ error: "Taarifa za kuingia si sahihi." }, { status: 401 });
    }
    await createSession({ id: admin.id, role: "admin" });
    return NextResponse.json({ ok: true, redirectTo: "/admin" });
  } catch {
    return NextResponse.json({ error: "Huduma haipatikani kwa sasa." }, { status: 503 });
  }
}
