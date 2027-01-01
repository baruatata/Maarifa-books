import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export async function GET() {
  try {
    const result = await getPool().query(
      "select distinct category from books where status='published' and nullif(trim(category),'') is not null order by category asc"
    );
    return NextResponse.json(
      { categories: result.rows.map(row => row.category) },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } }
    );
  } catch {
    return NextResponse.json({ error: "Makundi hayapatikani kwa sasa." }, { status: 503 });
  }
}
