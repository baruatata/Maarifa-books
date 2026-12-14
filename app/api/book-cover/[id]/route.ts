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

function imageTypeFromKey(key: string): string | null {
  const extension = key.split(".").pop()?.toLowerCase();
  const types: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    avif: "image/avif",
    gif: "image/gif",
  };
  return extension ? types[extension] ?? null : null;
}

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
    if (!object.Body) {
      return new NextResponse("Cover image unavailable", { status: 404 });
    }

    // Some migrated Neon Storage objects have no image Content-Type metadata
    // (or are tagged application/octet-stream). Their trusted catalog key
    // still carries the original image extension, so use it as a safe fallback.
    const storedType = (object.ContentType ?? "").split(";")[0].trim().toLowerCase();
    const contentType = ALLOWED_IMAGE_TYPES.has(storedType)
      ? storedType
      : imageTypeFromKey(book.cover_path);

    if (!contentType || !ALLOWED_IMAGE_TYPES.has(contentType)) {
      return new NextResponse("Cover image unavailable", { status: 415 });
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
  } catch (error) {
    console.error("[book-cover] Failed to load approved cover", error);
    return new NextResponse("Cover image unavailable", { status: 502 });
  }
}
