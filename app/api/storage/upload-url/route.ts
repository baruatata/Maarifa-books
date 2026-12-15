import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { createNeonUploadUrl } from "@/lib/neon-storage";

const ALLOWED = new Set(["application/pdf","application/epub+zip","image/jpeg","image/png","image/webp","audio/mpeg","audio/mp4"]);
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Ingia kwanza." }, { status: 401 });
    const body = await request.json();
    const path = typeof body.path === "string" ? body.path : "";
    const contentType = typeof body.contentType === "string" ? body.contentType : "";
    const size = Number(body.size);
    if (!path.startsWith(user.id + "/") || path.includes("..") || path.startsWith("/")) return NextResponse.json({ error: "Njia ya faili si sahihi." }, { status: 400 });
    if (!path.startsWith(user.id + "/avatars/")) {
      const { data: application } = await supabase.from("seller_applications").select("status").eq("user_id", user.id).maybeSingle();
      if (application?.status !== "approved") return NextResponse.json({ error: "Akaunti ya muuzaji bado haijaidhinishwa." }, { status: 403 });
    }
    if (!ALLOWED.has(contentType) || !Number.isSafeInteger(size) || size < 1 || size > 100 * 1024 * 1024) return NextResponse.json({ error: "Aina au ukubwa wa faili haukubaliki." }, { status: 400 });
    const url = await createNeonUploadUrl(path, contentType, size);
    return NextResponse.json({ url });
  } catch (error) {
    console.error("Neon upload URL error", error);
    return NextResponse.json({ error: "Hifadhi ya Neon haipatikani kwa sasa." }, { status: 503 });
  }
}
