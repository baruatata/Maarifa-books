import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

export async function GET() {
  const session = await readSession();
  if (!session || session.role !== "admin") return NextResponse.json({ error: "Huruhusiwi." }, { status: 403 });
  try {
    const result = await getPool().query(
      `select id,full_name,email,phone,seller_status,created_at
       from accounts where role='seller' order by created_at desc limit 200`
    );
    return NextResponse.json({ sellers: result.rows });
  } catch {
    return NextResponse.json({ error: "Imeshindikana kupata orodha ya wauzaji." }, { status: 503 });
  }
}
