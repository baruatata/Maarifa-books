import { NextResponse } from "next/server";
import { getNeonAuth } from "@/lib/neon-auth/server";
import { getNeonAuthProfileForSession } from "@/lib/neon-auth/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // getSession validates the server-managed Neon Auth session cookie.
    const { data: session, error } = await getNeonAuth().getSession();

    if (error || !session?.user?.id) {
      return NextResponse.json(
        { ok: false, error: "UNAUTHENTICATED" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    // The identity is taken only from the verified session, never from query
    // parameters, request JSON, or client-provided headers.
    const profile = await getNeonAuthProfileForSession(session.user.id);

    if (!profile) {
      return NextResponse.json(
        { ok: false, error: "IDENTITY_NOT_MAPPED" },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        profile: {
          id: profile.id,
          fullName: profile.full_name,
          role: profile.role,
          migrationStatus: profile.migration_status,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    // Do not leak connection strings, SQL details, or auth internals.
    return NextResponse.json(
      { ok: false, error: "NEON_AUTH_BRIDGE_UNAVAILABLE" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
