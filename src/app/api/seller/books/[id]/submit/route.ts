import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await readSession();
  if (!session || session.role !== "seller") return NextResponse.json({ error: "Ingia kama muuzaji." }, { status: 401 });
  try {
    const result = await getPool().query(
      `update books b set status='pending_review',updated_at=now()
       from accounts a
       where b.id=$1 and b.seller_id=$2 and a.id=b.seller_id
         and a.seller_status='approved' and b.status in ('draft','rejected')
         and b.full_file_key is not null
         and (b.access_type='free' or (b.price_tzs>0 and b.sample_file_key is not null))
       returning b.id,b.title,b.status`,
      [id, session.id]
    );
    if (!result.rowCount) return NextResponse.json({ error: "Hakikisha akaunti imeidhinishwa, faili kamili na sampuli ya kitabu cha kulipia vimepakiwa, na bei ni sahihi." }, { status: 400 });
    return NextResponse.json({ ok: true, book: result.rows[0], message: "Kitabu kimetumwa kwa ukaguzi wa msimamizi." });
  } catch {
    return NextResponse.json({ error: "Imeshindikana kutuma kitabu kwa ukaguzi." }, { status: 503 });
  }
}
