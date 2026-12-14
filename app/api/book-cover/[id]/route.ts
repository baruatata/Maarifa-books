import { NextResponse } from "next/server";
import { getApprovedBookById } from "@/lib/neon-catalog";
import { getNeonObject } from "@/lib/neon-storage";

export const runtime = "nodejs";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return new NextResponse("Not found", { status: 404 });
    }

    const book = await getApprovedBookById(id);
    if (!book?.cover_path) {
      return new NextResponse("Not found", { status: 404 });
    }

    const object = await getNeonObject(book.cover_path);
    const contentType = (object.ContentType ?? "").split(";")[0].trim().toLowerCase();
    if (!object.Body || !ALLOWED_IMAGE_TYPES.has(contentType)) {
      return new NextResponse("Cover image unavailable", { status: 404 });
    }

    const headers = new Headers({
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    });
    if (object.ContentLength !== undefined) {
      headers.set("Content-Length", String(object.ContentLength));
    }
    if (object.ETag) headers.set("ETag", object.ETag);

    return new Response(object.Body.transformToWebStream(), { status: 200, headers });
  } catch {
    return new NextResponse("Cover image unavailable", { status: 404 });
  }
}
