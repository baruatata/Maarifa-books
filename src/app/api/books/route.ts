import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";

const querySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional()
});

export async function GET(request: NextRequest) {
  try {
    const parsed = querySchema.safeParse({
      q: request.nextUrl.searchParams.get("q") || undefined,
      category: request.nextUrl.searchParams.get("category") || undefined
    });
    if (!parsed.success) return NextResponse.json({ error: "Vigezo vya utafutaji si sahihi." }, { status: 400 });
    const { q, category } = parsed.data;
    const result = await getPool().query(
      `select b.id,b.title,b.author_name,b.description,b.category,b.language,b.access_type,b.price_tzs,case when b.cover_image_key is not null then '/api/books/' || b.id::text || '/cover' else null end as cover_image_url,b.published_at,a.full_name as seller_name
       from books b join accounts a on a.id=b.seller_id
       where b.status='published'
         and ($1::text is null or b.title ilike '%' || $1 || '%' or b.author_name ilike '%' || $1 || '%' or b.description ilike '%' || $1 || '%')
         and ($2::text is null or b.category=$2)
       order by b.published_at desc nulls last limit 60`,
      [q || null, category || null]
    );
    return NextResponse.json({ books: result.rows });
  } catch {
    return NextResponse.json({ error: "Maktaba haipatikani kwa sasa." }, { status: 503 });
  }
}
