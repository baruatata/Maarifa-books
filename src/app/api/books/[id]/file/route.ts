import { NextRequest, NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getPool } from "@/lib/db";
import { getStorageClient, getStorageConfig } from "@/lib/storage";
import { verifyReaderGrant } from "@/lib/reader-grant";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = request.cookies.get(`maarifa_reader_${id}`)?.value;
  if (!token) return NextResponse.json({ error: "Thibitisha coupon ili kusoma kitabu." }, { status: 401 });
  const phone = await verifyReaderGrant(token, id);
  if (!phone) return NextResponse.json({ error: "Ruhusa ya kusoma imeisha. Ingiza coupon tena." }, { status: 401 });

  try {
    const result = await getPool().query(
      "select full_file_key,file_format from books where id=$1 and status='published'",
      [id]
    );
    const book = result.rows[0];
    if (!book?.full_file_key) return NextResponse.json({ error: "Faili la kitabu halijapatikana." }, { status: 404 });
    const { bucket } = getStorageConfig();
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: book.full_file_key,
      ResponseContentDisposition: "inline",
      ResponseContentType: book.file_format === "pdf" ? "application/pdf" : "application/epub+zip"
    });
    const url = await getSignedUrl(getStorageClient(), command, { expiresIn: 300 });
    return NextResponse.redirect(url, 302);
  } catch {
    return NextResponse.json({ error: "Reader haipatikani kwa sasa." }, { status: 503 });
  }
}
