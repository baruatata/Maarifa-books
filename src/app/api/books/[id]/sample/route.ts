import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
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

    if (!book?.sample_file_key) {
      return NextResponse.json({ error: "Sampuli ya kitabu haipatikani." }, { status: 404 });
    }

    const { bucket } = getStorageConfig();
    const object = await getStorageClient().send(
      new GetObjectCommand({ Bucket: bucket, Key: book.sample_file_key })
    );

    if (!object.Body) {
      return NextResponse.json({ error: "Faili la sampuli halijapatikana." }, { status: 404 });
    }

    const bytes = await object.Body.transformToByteArray();
    const body = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(body).set(bytes);

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": book.file_format === "epub" ? "application/epub+zip" : "application/pdf",
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    console.error("[books/sample] Unable to stream sample file:", error);
    return NextResponse.json({ error: "Sampuli haipatikani kwa sasa." }, { status: 503 });
  }
}
