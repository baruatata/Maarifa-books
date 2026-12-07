import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const otpType = requestUrl.searchParams.get("type");
  const requestedNext = requestUrl.searchParams.get("next") ||
    (otpType === "recovery" ? "/auth/reset-password" : "/dashboard");
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//")
    ? requestedNext
    : "/dashboard";
  const supabase = await createClient();

  // Supabase PKCE links arrive with a code; some email templates/providers
  // instead deliver a token_hash and OTP type. Support both formats.
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, requestUrl.origin));
    }
  } else if (tokenHash && (otpType === "recovery" || otpType === "signup" || otpType === "email" || otpType === "magiclink" || otpType === "invite" || otpType === "email_change")) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    });
    if (!error) {
      const destination = otpType === "recovery" ? "/auth/reset-password" : next;
      return NextResponse.redirect(new URL(destination, requestUrl.origin));
    }
  }

  return NextResponse.redirect(
    new URL(
      "/auth/sahau-nenosiri?error=" +
        encodeURIComponent("Kiungo kimeisha muda au si sahihi. Omba kiungo kipya."),
      requestUrl.origin,
    ),
  );
}
