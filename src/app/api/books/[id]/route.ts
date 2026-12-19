import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const result = await getPool().query(
      `select b.id,b.title,b.author_name,b.description,b.category,b.language,b.access_type,b.price_tzs,
              b.file_format,b.cover_image_key,a.full_name as seller_name,a.phone as seller_phone
       from books b join accounts a on a.id=b.seller_id
       where b.id=$1 and b.status='published'`,
      [id]
    );
    if (!result.rowCount) return NextResponse.json({ error: "Kitabu hakipatikani." }, { status: 404 });
    return NextResponse.json({ book: result.rows[0] });
  } catch {
    return NextResponse.json({ error: "Taarifa za kitabu hazipatikani kwa sasa." }, { status: 503 });
  }
}
