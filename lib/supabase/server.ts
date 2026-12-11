import { createServerClient } from "@supabase/ssr";
import { NeonPostgrestClient } from "@neon/postgrest-js";
import { cookies } from "next/headers";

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

  // The Neon URL is only configured for the migration Preview branch.
  // Supabase Auth remains the identity provider while database queries use Neon.
  const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
  if (!dataApiUrl) return authClient;

  const neonData = new NeonPostgrestClient({
    dataApiUrl,
    options: {
      db: { schema: "public" },
      global: {
        fetch: async (input, init) => {
          const { data: { session } } = await authClient.auth.getSession();
          const headers = new Headers(init?.headers);
          if (session?.access_token) {
            headers.set("Authorization", `Bearer ${session.access_token}`);
          } else {
            headers.delete("Authorization");
          }
          return fetch(input, { ...init, headers, cache: "no-store" });
        },
      },
    },
  });

  // Preserve Supabase Auth, Functions and Storage while routing PostgREST
  // table queries and RPC calls to Neon on the migration Preview only.
  return new Proxy(authClient, {
    get(target, property, receiver) {
      if (property === "from") return neonData.from.bind(neonData);
      if (property === "rpc") return neonData.rpc.bind(neonData);
      return Reflect.get(target, property, receiver);
    },
  });
}
