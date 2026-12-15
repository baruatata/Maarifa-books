import { createServerClient } from "@supabase/ssr";
import { NeonPostgrestClient } from "@neon/postgrest-js";
import { cookies, headers } from "next/headers";
import { getBetterAuth } from "@/lib/better-auth/server";

export async function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) throw new Error("Missing Supabase Auth environment variables");

  const cookieStore = await cookies();
  const authClient = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Cookie refresh is handled by middleware in routes that need it.
        }
      },
    },
  });

  // The Neon URL is configured only for the migration Preview branch.
  // Better Auth JWTs take priority when the candidate Data API flag is enabled;
  // legacy Supabase sessions remain a temporary rollback fallback.
  const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
  if (!dataApiUrl) return authClient;

  const neonData = new NeonPostgrestClient({
    dataApiUrl,
    options: {
      db: { schema: "public" },
      global: {
        fetch: async (input, init) => {
          const requestHeaders = new Headers(init?.headers);
          let accessToken: string | null = null;
          try {
            if (process.env.NEON_BETTER_AUTH_DATA_API_ENABLED === "true") {
              const sessionHeaders = await headers();
              const result = await getBetterAuth().api.getToken({ headers: sessionHeaders });
              accessToken = result?.token ?? null;
            }
          } catch {
            // Existing Supabase sessions remain available during staged migration.
          }
          if (!accessToken) {
            const { data: { session } } = await authClient.auth.getSession();
            accessToken = session?.access_token ?? null;
          }
          if (accessToken) requestHeaders.set("Authorization", `Bearer ${accessToken}`);
          else requestHeaders.delete("Authorization");
          return fetch(input, { ...init, headers: requestHeaders, cache: "no-store" });
        },
      },
    },
  });

  // Keep legacy Supabase session support during rollback while routing table
  // queries and RPC calls to the candidate Neon Data API.
  return new Proxy(authClient, {
    get(target, property, receiver) {
      if (property === "from") return neonData.from.bind(neonData);
      if (property === "rpc") return neonData.rpc.bind(neonData);
      return Reflect.get(target, property, receiver);
    },
  });
}
