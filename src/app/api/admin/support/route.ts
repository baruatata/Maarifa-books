import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await readSession();
  if (!session || session.role !== "admin") return NextResponse.json({ error: "Huna ruhusa." }, { status: 403 });
  try {
    const result = await getPool().query(
      `select t.id,t.subject,t.category,t.status,t.created_at,t.updated_at,
        a.full_name as customer_name,a.phone as customer_phone,a.email as customer_email,
        coalesce(json_agg(json_build_object('id',m.id,'sender_role',m.sender_role,'message',m.message,'created_at',m.created_at) order by m.created_at)
          filter (where m.id is not null),'[]'::json) as messages
       from support_threads t join accounts a on a.id=t.customer_id
       left join support_messages m on m.thread_id=t.id
       group by t.id,a.id order by t.updated_at desc limit 100`
    );
    return NextResponse.json({ threads: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Imeshindikana kupakia kikasha cha wateja." }, { status: 503 });
  }
}

const schema = z.object({
  threadId: z.string().uuid(),
  message: z.string().trim().min(1).max(3000).optional(),
  status: z.enum(["waiting_admin","waiting_customer","closed"]).optional()
}).refine(data => Boolean(data.message || data.status), { message: "Jibu au chagua hali ya ombi." });

export async function POST(request: NextRequest) {
  const session = await readSession();
  if (!session || session.role !== "admin") return NextResponse.json({ error: "Huna ruhusa." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Taarifa za jibu si sahihi." }, { status: 400 });
  const data = parsed.data;
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const found = await client.query("select id from support_threads where id=$1 for update", [data.threadId]);
    if (!found.rowCount) {
      await client.query("rollback");
      return NextResponse.json({ error: "Ombi halijapatikana." }, { status: 404 });
    }
    if (data.message) {
      await client.query("insert into support_messages(thread_id,sender_id,sender_role,message) values($1,$2,'admin',$3)", [data.threadId,session.id,data.message]);
      await client.query("update support_threads set status='waiting_customer',updated_at=now() where id=$1", [data.threadId]);
    } else if (data.status) {
      await client.query("update support_threads set status=$1,updated_at=now() where id=$2", [data.status,data.threadId]);
    }
    await client.query("commit");
    return NextResponse.json({ ok: true, message: "Mabadiliko yamehifadhiwa." });
  } catch {
    await client.query("rollback").catch(() => {});
    return NextResponse.json({ error: "Imeshindikana kuhifadhi jibu." }, { status: 503 });
  } finally {
    client.release();
  }
}
