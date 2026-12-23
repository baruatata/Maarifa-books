import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

const schema = z.object({
  bookId: z.string().uuid(),
  status: z.enum(["published", "rejected"])
});

export async function GET() {
  const session = await readSession();
  if (!session || session.role !== "admin") return NextResponse.json({ error: "Huruhusiwi." }, { status: 403 });
  try {
    const result = await getPool().query(
      `select b.id,b.title,b.author_name,b.category,b.access_type,b.price_tzs,b.status,b.created_at,
              a.full_name as seller_name,a.email as seller_email
       from books b join accounts a on a.id=b.seller_id
       where b.status='pending_review'
       order by b.created_at asc limit 100`
    );
    return NextResponse.json({ books: result.rows });
  } catch {
    return NextResponse.json({ error: "Imeshindikana kupata vitabu vya ukaguzi." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await readSession();
  if (!session || session.role !== "admin") return NextResponse.json({ error: "Huruhusiwi." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Taarifa za kitabu si sahihi." }, { status: 400 });
  let client;
  let transactionStarted = false;
  try {
    client = await getPool().connect();
    await client.query("begin");
    transactionStarted = true;
    const result = await client.query(
      `update books b
       set status=$1::book_status,
           published_at=case when $1::book_status='published'::book_status then now() else null end,
           updated_at=now()
       from accounts a
       where b.id=$2 and b.seller_id=a.id and b.status='pending_review' and a.seller_status='approved'
       returning b.id,b.title,b.seller_id,b.status`,
      [parsed.data.status, parsed.data.bookId]
    );
    if (!result.rowCount) {
      await client.query("rollback");
      transactionStarted = false;
      return NextResponse.json({ error: "Kitabu hakipo kwenye foleni ya ukaguzi au muuzaji hajaidhinishwa." }, { status: 404 });
    }
    const book = result.rows[0];
    await client.query(
      "insert into notifications(account_id,event_type,title,body) values($1,'book_review',$2,$3)",
      [book.seller_id, "Matokeo ya ukaguzi wa kitabu", parsed.data.status === "published" ? `Kitabu “${book.title}” kimeidhinishwa na kuchapishwa.` : `Kitabu “${book.title}” hakijaidhinishwa. Kagua taarifa zake na uwasilishe tena.`]
    );
    await client.query(
      "insert into audit_events(actor_id,action,target_type,target_id,metadata) values($1,$2,'book',$3,$4::jsonb)",
      [session.id, parsed.data.status === "published" ? "book_published" : "book_rejected", book.id, JSON.stringify({ status: parsed.data.status })]
    );
    await client.query("commit");
    return NextResponse.json({ ok: true, book });
  } catch (error) {
    console.error("[admin/books] Failed to save review decision:", error);
    if (client && transactionStarted) {
      try { await client.query("rollback"); } catch (rollbackError) {
        console.error("[admin/books] Rollback failed:", rollbackError);
      }
    }
    return NextResponse.json({ error: "Imeshindikana kuhifadhi uamuzi wa ukaguzi. Tafadhali jaribu tena au wasiliana na msimamizi." }, { status: 503 });
  } finally {
    client?.release();
  }
}
