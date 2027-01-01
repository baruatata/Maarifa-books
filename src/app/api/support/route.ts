import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await readSession();
  if (!session || session.role !== "customer") return NextResponse.json({ error: "Ingia kwenye akaunti ya mteja." }, { status: 401 });
  try {
    const result = await getPool().query(
      `select t.id,t.subject,t.category,t.status,t.created_at,t.updated_at,
        coalesce(json_agg(json_build_object('id',m.id,'sender_role',m.sender_role,'message',m.message,'created_at',m.created_at) order by m.created_at)
          filter (where m.id is not null),'[]'::json) as messages
       from support_threads t left join support_messages m on m.thread_id=t.id
       where t.customer_id=$1 group by t.id order by t.updated_at desc limit 50`,
      [session.id]
    );
    return NextResponse.json({ threads: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Imeshindikana kupakia ujumbe wa msaada." }, { status: 503 });
  }
}

const schema = z.object({
  threadId: z.string().uuid().optional(),
  category: z.string().trim().min(2).max(40).optional(),
  subject: z.string().trim().min(2).max(140).optional(),
  message: z.string().trim().min(5).max(3000)
});

export async function POST(request: NextRequest) {
  const session = await readSession();
  if (!session || session.role !== "customer") return NextResponse.json({ error: "Ingia kwenye akaunti ya mteja." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Jaza mada na ujumbe kwa usahihi (angalau herufi 5)." }, { status: 400 });
  const data = parsed.data;
  const client = await getPool().connect();
  try {
    await client.query("begin");
    let threadId = data.threadId;
    if (threadId) {
      const owned = await client.query("select id from support_threads where id=$1 and customer_id=$2 and status <> 'closed' for update", [threadId, session.id]);
      if (!owned.rowCount) {
        await client.query("rollback");
        return NextResponse.json({ error: "Ombi halipo au limefungwa." }, { status: 404 });
      }
    } else {
      if (!data.subject || !data.category) {
        await client.query("rollback");
        return NextResponse.json({ error: "Weka mada na aina ya ujumbe." }, { status: 400 });
      }
      const created = await client.query(
        "insert into support_threads(customer_id,subject,category) values($1,$2,$3) returning id",
        [session.id, data.subject, data.category]
      );
      threadId = created.rows[0].id;
    }
    await client.query(
      "insert into support_messages(thread_id,sender_id,sender_role,message) values($1,$2,'customer',$3)",
      [threadId, session.id, data.message]
    );
    await client.query("update support_threads set status='waiting_admin',updated_at=now() where id=$1", [threadId]);
    await client.query("commit");
    return NextResponse.json({ ok: true, threadId, message: "Ujumbe wako umetumwa. Timu yetu itakujibu hapa." });
  } catch {
    await client.query("rollback").catch(() => {});
    return NextResponse.json({ error: "Ujumbe haukutumwa. Jaribu tena." }, { status: 503 });
  } finally {
    client.release();
  }
}
