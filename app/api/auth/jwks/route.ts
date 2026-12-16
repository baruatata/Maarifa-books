import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Jwk = Record<string, unknown>;
type Jwks = { keys: Jwk[] };

function baseUrl() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

async function readJwks(url: URL): Promise<Jwks> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error("JWKS provider unavailable");
  const payload: unknown = await response.json();
  if (
    !payload ||
    typeof payload !== "object" ||
    !("keys" in payload) ||
    !Array.isArray((payload as { keys?: unknown }).keys)
  ) {
    throw new Error("Invalid JWKS response");
  }
  const keys = (payload as { keys: unknown[] }).keys;
  if (!keys.every((key) =>
    key !== null &&
    typeof key === "object" &&
    typeof (key as Jwk).kid === "string" &&
    typeof (key as Jwk).kty === "string"
  )) {
    throw new Error("Invalid JWKS key");
  }
  return { keys: keys as Jwk[] };
}

/**
 * Transitional JWKS set for the Neon Data API. It deliberately publishes
 * both Supabase's legacy signing keys and the self-hosted Better Auth keys,
 * so existing sessions remain valid while accounts are migrated.
 *
 * Do not point the Neon Data API at this endpoint until the Preview route
 * has been verified and the Data API has been safely reprovisioned.
 */
export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    return NextResponse.json(
      { error: "JWKS providers are not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const supabaseJwksUrl = new URL("/auth/v1/.well-known/jwks.json", supabaseUrl);
    const betterAuthJwksUrl = new URL("/api/better-auth/jwks", baseUrl());
    const [legacy, modern] = await Promise.all([
      readJwks(supabaseJwksUrl),
      readJwks(betterAuthJwksUrl),
    ]);

    const byKid = new Map<string, Jwk>();
    for (const key of [...legacy.keys, ...modern.keys]) {
      const kid = key.kid as string;
      const existing = byKid.get(kid);
      if (existing && JSON.stringify(existing) !== JSON.stringify(key)) {
        throw new Error("JWKS key identifier collision");
      }
      byKid.set(kid, key);
    }

    return NextResponse.json(
      { keys: [...byKid.values()] },
      {
        headers: {
          "Cache-Control": "public, max-age=300, stale-while-revalidate=60",
          "Access-Control-Allow-Origin": "*",
        },
      },
    );
  } catch {
    // Never return a partial key set: doing so could invalidate active sessions.
    return NextResponse.json(
      { error: "Unable to load all authentication signing keys." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
