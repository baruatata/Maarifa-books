import "server-only";

import { NeonPostgrestClient } from "@neon/postgrest-js";
import { headers } from "next/headers";
import { getBetterAuth } from "@/lib/better-auth/server";

/**
 * Compatibility import path retained for existing application pages.
 * Database reads and writes now go directly to the Neon Data API.
 * Better Auth is the only session/JWT provider; there is no Supabase fallback.
 */
export async function createClient() {
  const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
  if (!dataApiUrl) {
    throw new Error("Neon Data API haijawekwa kwenye mazingira ya tovuti.");
  }

  const sessionHeaders = await headers();
  return new NeonPostgrestClient({
    dataApiUrl,
    options: {
      db: { schema: "public" },
      global: {
        fetch: async (input, init) => {
          const requestHeaders = new Headers(init?.headers);
          let accessToken: string | null = null;
          try {
            const result = await getBetterAuth().api.getToken({ headers: sessionHeaders });
            accessToken = result?.token ?? null;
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
