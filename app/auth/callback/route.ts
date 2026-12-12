import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { NeonPostgrestClient } from "@neon/postgrest-js";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const otpType = requestUrl.searchParams.get("type");
  const requestedNext =
    requestUrl.searchParams.get("next") ||
    (otpType === "recovery" ? "/auth/reset-password" : "/dashboard");
  const next =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/dashboard";

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(
      new URL(
        "/auth/sahau-nenosiri?error=" +
          encodeURIComponent("Huduma ya akaunti haipatikani kwa sasa. Jaribu tena."),
        requestUrl.origin,
      ),
    );
  }

  // Keep this exact response: Supabase writes the verified session cookies
  // onto it, and replacing it after verifyOtp would discard those cookies.
  const response = NextResponse.redirect(new URL(next, requestUrl.origin));
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const syncNeonProfile = async () => {
    const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
    if (!dataApiUrl) return;
    const [{ data: { user } }, { data: { session } }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.auth.getSession(),
    ]);
    if (!user || !session) return;
    const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
    const neonData = new NeonPostgrestClient({
      dataApiUrl,
      options: {
        global: {
          fetch: async (input, init) => {
            const headers = new Headers(init?.headers);
            headers.set("Authorization", `Bearer ${session.access_token}`);
            return fetch(input, { ...init, headers, cache: "no-store" });
          },
        },
      },
    });
    const { error } = await neonData.rpc("sync_auth_profile", {
      p_user_id: user.id,
      p_full_name: typeof metadata.full_name === "string" ? metadata.full_name : null,
      p_phone: user.phone ?? (typeof metadata.phone === "string" ? metadata.phone : null),
      p_email: user.email ?? null,
      p_preferred_language: metadata.preferred_language === "en" ? "en" : "sw",
      p_phone_verified: Boolean(user.phone_confirmed_at),
    });
    if (error) console.error("Neon profile sync failed after Supabase auth callback", error.message);
  };

  const sendWelcomeSms = async () => {
    const [{ data: { user } }, { data: { session } }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.auth.getSession(),
    ]);
    if (!user || !session || user.user_metadata?.sms_welcome_consent !== true) return;
    if (!user.email_confirmed_at && !user.phone_confirmed_at) return;
    const endpoint = process.env.NEON_FUNCTION_MAARIFA_WELCOME_SMS_URL;
    const hookSecret = process.env.WELCOME_HOOK_SECRET;
    const phone = user.phone ?? user.user_metadata?.phone;
    if (!endpoint || !hookSecret || typeof phone !== "string" || !phone.trim()) {
      console.error("Welcome SMS skipped: server configuration or verified phone is missing.");
      return;
    }
    try {
      const result = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-welcome-hook-secret": hookSecret },
        body: JSON.stringify({ user_id: user.id, phone }),
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!result.ok) {
        const payload = await result.json().catch(() => null);
        console.error("Welcome SMS request failed:", payload?.error || result.status);
      }
    } catch (error) {
      console.error("Welcome SMS request failed:", error instanceof Error ? error.message : "unknown error");
    }
  };

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) { await syncNeonProfile(); await sendWelcomeSms(); return response; }
  } else if (
    tokenHash &&
    (otpType === "recovery" ||
      otpType === "signup" ||
      otpType === "email" ||
      otpType === "magiclink" ||
      otpType === "invite" ||
      otpType === "email_change")
  ) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    });
    // Return the same redirect response so its Set-Cookie headers reach
    // the browser together with the redirect to the password reset page.
    if (!error) { await syncNeonProfile(); await sendWelcomeSms(); return response; }
  }

  return NextResponse.redirect(
    new URL(
      "/auth/sahau-nenosiri?error=" +
        encodeURIComponent("Kiungo kimeisha muda au si sahihi. Omba kiungo kipya."),
      requestUrl.origin,
    ),
  );
}
