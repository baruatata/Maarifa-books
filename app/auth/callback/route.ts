import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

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

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return response;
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
    if (!error) return response;
  }

  return NextResponse.redirect(
    new URL(
      "/auth/sahau-nenosiri?error=" +
        encodeURIComponent("Kiungo kimeisha muda au si sahihi. Omba kiungo kipya."),
      requestUrl.origin,
    ),
  );
}
