import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { createNeonDownloadUrl } from "@/lib/neon-storage";
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Ingia kwanza." }, { status: 401 });
    const body = await request.json();
    const path = typeof body.path === "string" ? body.path : "";
    if (!path.startsWith(user.id + "/") || path.includes("..") || path.startsWith("/")) return NextResponse.json({ error: "Huruhusiwi kufungua faili hili." }, { status: 403 });
    return NextResponse.json({ url: await createNeonDownloadUrl(path, 900) });
  } catch (error) {
    console.error("Neon download URL error", error);
    return NextResponse.json({ error: "Imeshindikana kupata faili." }, { status: 503 });
  }
}
