import { betterAuthClient } from "@/lib/better-auth/client";

type Result = { data: any; error: { message: string } | null };
type AuthSessionClient = { auth: { getSession: () => Promise<{ data: { session: { access_token: string } | null }; error?: unknown }> } };

export async function invokeNeonSmsClient(
  client: AuthSessionClient,
  url: string | undefined,
  body: Record<string, unknown>,
): Promise<Result> {
  if (process.env.NEXT_PUBLIC_NEON_FUNCTIONS_SMS_ENABLED !== "true") {
    return { data: { success: false, error: "SMS za majaribio zimezimwa kwa sasa." }, error: null };
  }
  if (!url) return { data: null, error: { message: "Neon Function URL haijawekwa kwenye Preview." } };

  let accessToken: string | null = null;
  try {
    if (process.env.NEXT_PUBLIC_NEON_BETTER_AUTH_DATA_API_ENABLED === "true") {
      const result = await betterAuthClient.token();
      accessToken = result.data?.token ?? null;
    }
  } catch {
    // Keep the legacy session available during migration.
  }
  if (!accessToken) {
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (!sessionError) accessToken = session?.access_token ?? null;
  }
  if (!accessToken) return { data: null, error: { message: "Session haipo. Ingia tena." } };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return { data, error: { message: typeof data?.error === "string" ? data.error : `Neon Function HTTP ${response.status}.` } };
    }
    return { data, error: null };
  } catch {
    return { data: null, error: { message: "Neon Function haikupatikana. Jaribu tena." } };
  }
}
