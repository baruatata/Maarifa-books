import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { removeNeonObjects } from "@/lib/neon-storage";
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Ingia kwanza." }, { status: 401 });
    const body = await request.json();
    const paths = Array.isArray(body.paths) ? body.paths : [];
    if (!paths.length || paths.length > 100 || paths.some((path: unknown) => typeof path !== "string" || !path.startsWith(user.id + "/") || path.includes("..") || path.startsWith("/"))) {
      return NextResponse.json({ error: "Njia za mafaili si sahihi." }, { status: 400 });
    }
    await removeNeonObjects(paths);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Neon delete error", error);
    return NextResponse.json({ error: "Imeshindikana kufuta faili." }, { status: 503 });
  }
}
