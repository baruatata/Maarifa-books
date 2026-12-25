import { NextRequest, NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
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
    const object = await getStorageClient().send(new GetObjectCommand({ Bucket: bucket, Key: book.full_file_key }));
    if (!object.Body) return NextResponse.json({ error: "Faili la kitabu halijapatikana." }, { status: 404 });
    const bytes = await object.Body.transformToByteArray();
    const body = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(body).set(bytes);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": book.file_format === "pdf" ? "application/pdf" : "application/epub+zip",
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    console.error("[books/file] Unable to stream reader file:", error);
    return NextResponse.json({ error: "Reader haipatikani kwa sasa." }, { status: 503 });
  }
}
