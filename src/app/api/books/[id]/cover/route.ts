import { NextRequest, NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getPool } from "@/lib/db";
import { getStorageClient, getStorageConfig } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const result = await getPool().query(
      "select cover_image_key from books where id=$1 and status='published'",
      [id]
    );
    const key = result.rows[0]?.cover_image_key;
    if (!key) return NextResponse.json({ error: "Jalada halipatikani." }, { status: 404 });
    const { bucket } = getStorageConfig();
    const url = await getSignedUrl(getStorageClient(), new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 });
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ error: "Jalada halipatikani kwa sasa." }, { status: 503 });
  }
}
