import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { GetBucketCorsCommand, PutBucketCorsCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";
import { getStorageClient, getStorageConfig } from "@/lib/storage";

export const runtime = "nodejs";

const schema = z.object({
  kind: z.enum(["full", "sample", "cover"]),
  fileName: z.string().trim().min(1).max(180),
  contentType: z.string().trim().min(1).max(100),
  size: z.number().int().positive()
});

const allowed: Record<string, string[]> = {
  full: ["application/pdf", "application/epub+zip"],
  sample: ["application/pdf", "application/epub+zip"],
  cover: ["image/jpeg", "image/png", "image/webp"]
};

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await readSession();
  if (!session || session.role !== "seller") return NextResponse.json({ error: "Ingia kama muuzaji." }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Taarifa za faili si sahihi." }, { status: 400 });
  const file = parsed.data;
  const maxSize = file.kind === "cover" ? 5 * 1024 * 1024 : 35 * 1024 * 1024;
  if (file.size > maxSize || !allowed[file.kind].includes(file.contentType)) {
    return NextResponse.json({ error: file.kind === "cover" ? "Jalada liwe JPG, PNG au WebP lisilozidi 5 MB." : "Kitabu au sample kiwe PDF/EPUB kisichozidi 35 MB." }, { status: 400 });
  }

  try {
    const pool = getPool();
    const book = await pool.query(
      `select b.id from books b
       join accounts a on a.id=b.seller_id
       where b.id=$1 and b.seller_id=$2
         and a.role='seller' and a.seller_status='approved'`,
      [id, session.id]
    );
    if (!book.rowCount) return NextResponse.json({ error: "Kitabu hakijapatikana kwenye akaunti yako." }, { status: 404 });

    const { bucket } = getStorageConfig();
    const allowedOrigins = new Set<string>([
      request.nextUrl.origin,
      "https://maarifabooks.vercel.app",
      "https://maarifabooks-git-preview-neon-c-49e292-baruatata-7134s-projects.vercel.app"
    ]);
    try {
      if (process.env.NEXT_PUBLIC_APP_URL) {
        allowedOrigins.add(new URL(process.env.NEXT_PUBLIC_APP_URL).origin);
      }
    } catch {
      // Ignore an invalid optional app URL; the explicit production and preview origins remain.
    }
    const storage = getStorageClient();
    let corsRules: Array<{ AllowedOrigins?: string[]; AllowedMethods?: string[]; AllowedHeaders?: string[]; ExposeHeaders?: string[]; MaxAgeSeconds?: number }> = [];
    try {
      const currentCors = await storage.send(new GetBucketCorsCommand({ Bucket: bucket }));
      corsRules = currentCors.CORSRules || [];
    } catch {
      corsRules = [];
    }
    const corsAlreadyAllowsUpload = corsRules.some(rule =>
      (rule.AllowedOrigins || []).some(origin => origin === "*" || allowedOrigins.has(origin)) &&
      (rule.AllowedMethods || []).includes("PUT")
    );
    if (!corsAlreadyAllowsUpload) {
      await storage.send(new PutBucketCorsCommand({
        Bucket: bucket,
        CORSConfiguration: {
          CORSRules: [...corsRules, {
            AllowedOrigins: [...allowedOrigins],
            AllowedMethods: ["PUT", "GET", "HEAD"],
            AllowedHeaders: ["*"],
            ExposeHeaders: ["ETag"],
            MaxAgeSeconds: 3600
          }]
        }
      }));
    }
    const extension = file.fileName.split(".").pop()?.toLowerCase() || "bin";
    const key = `private/sellers/${session.id}/books/${id}/${file.kind}-${randomUUID()}.${extension}`;
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: file.contentType,
      ContentLength: file.size,
      CacheControl: file.kind === "cover" ? "public, max-age=31536000, immutable" : undefined
    });
    const uploadUrl = await getSignedUrl(getStorageClient(), command, { expiresIn: 600 });
    return NextResponse.json({ ok: true, uploadUrl, key, expiresIn: 600 });
  } catch {
    return NextResponse.json({ error: "Hifadhi ya Neon Object Storage haijaunganishwa au ruhusa za CORS hazijawekwa." }, { status: 503 });
  }
}
