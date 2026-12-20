import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getPool } from "@/lib/db";
import { getStorageClient, getStorageConfig } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const result = await getPool().query(
      "select sample_file_key,file_format from books where id=$1 and status='published' and access_type='paid'",
      [id]
    );
    const book = result.rows[0];
    if (!book?.sample_file_key) return NextResponse.json({ error: "Sampuli ya kitabu haipatikani." }, { status: 404 });
    const { bucket } = getStorageConfig();
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: book.sample_file_key,
      ResponseContentDisposition: "inline",
      ResponseContentType: book.file_format === "epub" ? "application/epub+zip" : "application/pdf"
    });
    const url = await getSignedUrl(getStorageClient(), command, { expiresIn: 300 });
    return NextResponse.redirect(url, 302);
  } catch {
    return NextResponse.json({ error: "Sampuli haipatikani kwa sasa." }, { status: 503 });
  }
}
