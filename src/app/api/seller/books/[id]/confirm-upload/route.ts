import { NextRequest, NextResponse } from "next/server";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";
import { getStorageClient, getStorageConfig } from "@/lib/storage";

export const runtime = "nodejs";

const schema = z.object({
  kind: z.enum(["full", "sample", "cover"]),
  key: z.string().min(1).max(500),
  fileName: z.string().trim().min(1).max(180),
  size: z.number().int().positive(),
  contentType: z.string().min(1).max(100)
});

function matchesFileSignature(kind: "full" | "sample" | "cover", contentType: string, bytes: Uint8Array) {
  const b = Buffer.from(bytes);
  if (kind !== "cover") {
    if (contentType === "application/pdf") return b.subarray(0, 5).toString("ascii") === "%PDF-";
    if (contentType === "application/epub+zip") return b[0] === 0x50 && b[1] === 0x4b;
    return false;
  }
  if (contentType === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (contentType === "image/png") return b.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  if (contentType === "image/webp") return b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await readSession();
  if (!session || session.role !== "seller") return NextResponse.json({ error: "Ingia kama muuzaji." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Taarifa za faili si sahihi." }, { status: 400 });
  const data = parsed.data;
  const expectedPrefix = `private/sellers/${session.id}/books/${id}/${data.kind}-`;
  if (!data.key.startsWith(expectedPrefix)) return NextResponse.json({ error: "Faili hili haliruhusiwi." }, { status: 403 });

  try {
    const { bucket } = getStorageConfig();
    const object = await getStorageClient().send(new HeadObjectCommand({ Bucket: bucket, Key: data.key }));
    const actualSize = Number(object.ContentLength || 0);
    if (!actualSize || actualSize !== data.size || actualSize > (data.kind === "cover" ? 5 * 1024 * 1024 : 35 * 1024 * 1024)) {
      return NextResponse.json({ error: "Ukubwa wa faili hauendani na taarifa zilizotumwa." }, { status: 400 });
    }
    if (object.ContentType !== data.contentType) return NextResponse.json({ error: "Aina ya faili haijathibitishwa." }, { status: 400 });
    const firstBytes = await getStorageClient().send(new GetObjectCommand({ Bucket: bucket, Key: data.key, Range: "bytes=0-15" }));
    const signature = firstBytes.Body ? await firstBytes.Body.transformToByteArray() : new Uint8Array();
    if (!matchesFileSignature(data.kind, data.contentType, signature)) return NextResponse.json({ error: "Maudhui ya faili hayaendani na aina yake." }, { status: 400 });

    const client = await getPool().connect();
    try {
      await client.query("begin");
      const owned = await client.query(
        `select b.id from books b
         join accounts a on a.id=b.seller_id
         where b.id=$1 and b.seller_id=$2
           and a.role='seller' and a.seller_status='approved'
         for update of b`,
        [id, session.id]
      );
      if (!owned.rowCount) {
        await client.query("rollback");
        return NextResponse.json({ error: "Kitabu hakijapatikana." }, { status: 404 });
      }
      const columns: Record<string, string> = {
        full: "full_file_key",
        sample: "sample_file_key",
        cover: "cover_image_key"
      };
      await client.query(
        `update books set ${columns[data.kind]}=$1, updated_at=now() where id=$2`,
        [data.key, id]
      );
      if (data.kind === "full") {
        const format = data.contentType === "application/pdf" ? "pdf" : "epub";
        await client.query(
          "update books set file_format=$1,file_size_bytes=$2 where id=$3",
          [format, actualSize, id]
        );
      }
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
    return NextResponse.json({ ok: true, message: "Faili limehifadhiwa kwenye hifadhi binafsi." });
  } catch {
    return NextResponse.json({ error: "Imeshindikana kuthibitisha faili kwenye Neon Object Storage. Kagua ruhusa za hifadhi na muunganisho wa database." }, { status: 503 });
  }
}
