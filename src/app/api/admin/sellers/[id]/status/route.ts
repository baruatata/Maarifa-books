import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

const schema = z.object({ status: z.enum(["approved", "rejected", "suspended"]) });

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await readSession();
  if (!session || session.role !== "admin") return NextResponse.json({ error: "Huruhusiwi." }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Hali uliyochagua si sahihi." }, { status: 400 });

  const client = await getPool().connect();
  try {
    await client.query("begin");
    const updated = await client.query(
      "update accounts set seller_status=$1, updated_at=now() where id=$2 and role='seller' returning id,full_name,email,phone,seller_status",
      [parsed.data.status, id]
    );
    if (!updated.rowCount) {
      await client.query("rollback");
      return NextResponse.json({ error: "Muuzaji hajapatikana." }, { status: 404 });
    }
    const seller = updated.rows[0];
    await client.query(
      "insert into notifications(account_id,event_type,title,body) values($1,$2,$3,$4)",
      [seller.id, "seller_status", "Taarifa ya akaunti ya muuzaji", `Hali ya ombi lako la uuzaji ni: ${seller.seller_status}.`]
    );
    await client.query(
      "insert into audit_events(actor_id,action,target_type,target_id,metadata) values($1,$2,'account',$3,$4::jsonb)",
      [session.id, "seller_status_changed", seller.id, JSON.stringify({ status: seller.seller_status })]
    );
    await client.query("commit");
    return NextResponse.json({ ok: true, seller });
  } catch {
    await client.query("rollback");
    return NextResponse.json({ error: "Imeshindikana kubadilisha hali ya muuzaji." }, { status: 503 });
  } finally {
    client.release();
  }
}
