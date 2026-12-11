import { createServerClient } from "@supabase/ssr";
import { NeonPostgrestClient } from "@neon/postgrest-js";
import { cookies } from "next/headers";

let cachedAnonymousToken: string | null = null;
let cachedAnonymousTokenExpiresAt = 0;

async function getNeonAnonymousToken(dataApiUrl: string): Promise<string> {
  if (cachedAnonymousToken && Date.now() < cachedAnonymousTokenExpiresAt) {
    return cachedAnonymousToken;
  }

  const authUrl = new URL(dataApiUrl);
  authUrl.hostname = authUrl.hostname.replace(".apirest.", ".neonauth.");
  authUrl.pathname = authUrl.pathname.replace(/\/rest\/v1\/?$/, "/auth");
  authUrl.search = "";
  authUrl.hash = "";

  const response = await fetch(new URL("token/anonymous", authUrl.toString().replace(/\/$/, "") + "/"), {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Neon anonymous token request failed (${response.status})`);
  }

  const result = (await response.json()) as { token?: unknown; expires_at?: unknown };
  if (typeof result.token !== "string" || !result.token) {
    throw new Error("Neon Auth did not return an anonymous access token");
  }

  const expiresAt = Number(result.expires_at);
  const expiryMs = Number.isFinite(expiresAt) && expiresAt > 0
    ? (expiresAt < 1_000_000_000_000 ? expiresAt * 1000 : expiresAt)
    : Date.now() + 5 * 60 * 1000;

  cachedAnonymousToken = result.token;
  cachedAnonymousTokenExpiresAt = expiryMs > Date.now() + 30_000 ? expiryMs - 30_000 : Date.now();
  return result.token;
}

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
          const accessToken = session?.access_token ?? await getNeonAnonymousToken(dataApiUrl);
          const headers = new Headers(init?.headers);
          headers.set("Authorization", `Bearer ${accessToken}`);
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
