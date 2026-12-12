import type { SupabaseClient } from "@supabase/supabase-js";

type Result = { data: any; error: { message: string } | null };

export async function invokeNeonSmsClient(
  client: Pick<SupabaseClient, "auth">,
  url: string | undefined,
  body: Record<string, unknown>,
): Promise<Result> {
  if (process.env.NEXT_PUBLIC_NEON_FUNCTIONS_SMS_ENABLED !== "true") {
    return { data: { success: false, error: "SMS za majaribio zimezimwa kwa sasa." }, error: null };
  }
  if (!url) return { data: null, error: { message: "Neon Function URL haijawekwa kwenye Preview." } };

  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError || !session?.access_token) {
    return { data: null, error: { message: "Session haipo. Ingia tena." } };
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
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
