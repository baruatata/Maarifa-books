import { NeonPostgrestClient } from "@neon/postgrest-js";
import { betterAuthClient } from "@/lib/better-auth/client";

/**
 * Compatibility import path retained for existing components.
 * Browser database access is Neon-only and authenticates with Better Auth JWTs.
 */
export function createClient() {
  const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
  if (!dataApiUrl) {
    throw new Error("Neon Data API haijawekwa kwenye mazingira ya tovuti.");
  }

  return new NeonPostgrestClient({
    dataApiUrl,
    options: {
      db: { schema: "public" },
      global: {
        fetch: async (input, init) => {
          const requestHeaders = new Headers(init?.headers);
          let accessToken: string | null = null;
          try {
            const result = await betterAuthClient.token();
            accessToken = result.data?.token ?? null;
          } catch {
            // Public/anonymous requests intentionally use Neon anon permissions.
          }
          if (accessToken) requestHeaders.set("Authorization", `Bearer ${accessToken}`);
          else requestHeaders.delete("Authorization");
          return fetch(input, { ...init, headers: requestHeaders, cache: "no-store" });
        },
      },
    },
  });
}
