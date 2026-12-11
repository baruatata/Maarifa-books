import { createBrowserClient } from "@supabase/ssr";
import { NeonPostgrestClient } from "@neon/postgrest-js";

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

  // Keep Supabase Auth active; send table and RPC calls to Neon in Preview.
  return new Proxy(authClient, {
    get(target, property, receiver) {
      if (property === "from") return neonData.from.bind(neonData);
      if (property === "rpc") return neonData.rpc.bind(neonData);
      return Reflect.get(target, property, receiver);
    },
  });
}
