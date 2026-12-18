import { createBrowserClient } from "@supabase/ssr";
import { NeonPostgrestClient } from "@neon/postgrest-js";
import { betterAuthClient } from "@/lib/better-auth/client";

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) throw new Error("Missing Supabase Auth environment variables");

  const authClient = createBrowserClient(supabaseUrl, supabaseKey);
  const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
  if (!dataApiUrl) return authClient;

  const neonData = new NeonPostgrestClient({
    dataApiUrl,
    options: {
      db: { schema: "public" },
      global: {
        fetch: async (input, init) => {
          const headers = new Headers(init?.headers);
          let accessToken: string | null = null;
          try {
            if (process.env.NEXT_PUBLIC_NEON_BETTER_AUTH_DATA_API_ENABLED === "true") {
              const result = await betterAuthClient.token();
              accessToken = result.data?.token ?? null;
            }
          } catch {
            // Existing Supabase sessions remain available during staged migration.
          }
          if (!accessToken) {
            const { data: { session } } = await authClient.auth.getSession();
            accessToken = session?.access_token ?? null;
          }
          if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
          else headers.delete("Authorization");
          return fetch(input, { ...init, headers, cache: "no-store" });
        },
      },
    },
  });

  // Use Better Auth JWTs for Neon table/RPC calls when enabled; keep legacy fallback.
  return new Proxy(authClient, {
    get(target, property, receiver) {
      if (property === "from") return neonData.from.bind(neonData);
      if (property === "rpc") return neonData.rpc.bind(neonData);
      return Reflect.get(target, property, receiver);
    },
  });
}
