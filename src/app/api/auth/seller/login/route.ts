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
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Barua pepe au nenosiri si sahihi." }, { status: 400 });
    const result = await getPool().query(
      "select id, role, password_hash, seller_status from accounts where email=$1 and role='seller' limit 1",
      [parsed.data.email.toLowerCase()]
    );
    const account = result.rows[0];
    if (!account?.password_hash || !(await compare(parsed.data.password, account.password_hash))) {
      return NextResponse.json({ error: "Barua pepe au nenosiri si sahihi." }, { status: 401 });
    }
    if (account.seller_status === "suspended" || account.seller_status === "rejected") {
      return NextResponse.json({ error: "Akaunti hii imesimamishwa au ombi limekataliwa. Wasiliana na usimamizi." }, { status: 403 });
    }
    await createSession({ id: account.id, role: "seller" });
    return NextResponse.json({
      ok: true,
      sellerStatus: account.seller_status,
      redirectTo: "/dashboard"
    });
  } catch {
    return NextResponse.json({ error: "Huduma haipatikani kwa sasa." }, { status: 503 });
  }
}
