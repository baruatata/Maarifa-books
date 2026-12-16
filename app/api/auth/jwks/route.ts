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

class JwksProviderError extends Error {
  constructor(
    readonly provider: "supabase" | "better-auth",
    readonly status?: number,
    readonly code?: string,
  ) {
    super("JWKS provider request failed");
    this.name = "JwksProviderError";
  }
}

async function readJwks(url: URL, provider: JwksProviderError["provider"]): Promise<Jwks> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch (error) {
    const cause = error instanceof Error && "cause" in error
      ? (error as Error & { cause?: { code?: unknown } }).cause
      : undefined;
    const code = typeof cause?.code === "string" ? cause.code : (
      error instanceof Error && error.name === "TimeoutError" ? "TIMEOUT" : "FETCH_FAILED"
    );
    throw new JwksProviderError(provider, undefined, code);
  }

  if (!response.ok) throw new JwksProviderError(provider, response.status, "HTTP_ERROR");

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new JwksProviderError(provider, response.status, "INVALID_JSON");
  }
  if (
    !payload ||
    typeof payload !== "object" ||
    !("keys" in payload) ||
    !Array.isArray((payload as { keys?: unknown }).keys)
  ) {
    throw new JwksProviderError(provider, response.status, "INVALID_JWKS");
  }
  const keys = (payload as { keys: unknown[] }).keys;
  if (!keys.every((key) =>
    key !== null &&
    typeof key === "object" &&
    typeof (key as Jwk).kid === "string" &&
    typeof (key as Jwk).kty === "string"
  )) {
    throw new JwksProviderError(provider, response.status, "INVALID_KEY");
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
    const [legacyResult, modernResult] = await Promise.allSettled([
      readJwks(supabaseJwksUrl, "supabase"),
      readJwks(betterAuthJwksUrl, "better-auth"),
    ]);

    if (legacyResult.status === "rejected" || modernResult.status === "rejected") {
      for (const result of [legacyResult, modernResult]) {
        if (result.status === "rejected") {
          const error = result.reason;
          if (error instanceof JwksProviderError) {
            console.error("[auth:jwks] provider_failed", {
              provider: error.provider,
              status: error.status,
              code: error.code,
            });
          } else {
            console.error("[auth:jwks] provider_failed", { code: "UNEXPECTED_ERROR" });
          }
        }
      }
      throw new Error("One or more JWKS providers failed");
    }

    const legacy = legacyResult.value;
    const modern = modernResult.value;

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
  } catch (error) {
    if (!(error instanceof Error && error.message === "One or more JWKS providers failed")) {
      console.error("[auth:jwks] aggregation_failed", {
        code: error instanceof JwksProviderError ? error.code : "AGGREGATION_ERROR",
      });
    }
    // Never return a partial key set: doing so could invalidate active sessions.
    return NextResponse.json(
      { error: "Unable to load all authentication signing keys." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
