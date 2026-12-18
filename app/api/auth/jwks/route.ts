import { NextResponse } from "next/server";
import { getBetterAuthPublicJwks } from "@/lib/better-auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public signing-key endpoint for the isolated Neon Data API.
 * Read the Better Auth public keys from the candidate database directly.
 * Do not fetch our own Vercel route: Preview protection can reject server-to-
 * server requests even when the public JWKS route itself is reachable.
 */
export async function GET() {
  try {
    const jwks = await getBetterAuthPublicJwks();
    return NextResponse.json(jwks, {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=60",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    console.error("[auth:jwks] database_read_failed", {
      code: error instanceof Error ? error.name : "UNKNOWN_ERROR",
    });
    return NextResponse.json(
      { error: "Unable to load authentication signing keys." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
