import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getStorageClient, getStorageConfig } from "@/lib/storage";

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
      `select b.id,b.title,b.author_name,b.description,b.category,b.language,b.access_type,b.price_tzs,b.cover_image_key,b.published_at,a.full_name as seller_name
       from books b join accounts a on a.id=b.seller_id
       where b.status='published'
         and ($1::text is null or b.title ilike '%' || $1 || '%' or b.author_name ilike '%' || $1 || '%' or b.description ilike '%' || $1 || '%')
         and ($2::text is null or b.category=$2)
       order by b.published_at desc nulls last limit 60`,
      [q || null, category || null]
    );
    const books = await Promise.all(result.rows.map(async (book) => {
      const { cover_image_key, ...publicBook } = book;
      if (!cover_image_key) return { ...publicBook, cover_image_url: null };
      const { bucket } = getStorageConfig();
      const cover_image_url = await getSignedUrl(getStorageClient(), new GetObjectCommand({ Bucket: bucket, Key: cover_image_key }), { expiresIn: 3600 });
      return { ...publicBook, cover_image_url };
    }));
    return NextResponse.json({ books }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ error: "Maktaba haipatikani kwa sasa." }, { status: 503 });
  }
}
