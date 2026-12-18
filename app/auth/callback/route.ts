import { NextRequest, NextResponse } from "next/server";

/**
 * Legacy Supabase callback retired during the Neon authentication migration.
 * New verification and password-recovery links are handled by Better Auth.
 */
export async function GET(request: NextRequest) {
  const requestedNext = request.nextUrl.searchParams.get("next") || "/dashboard";
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//")
    ? requestedNext
    : "/dashboard";
  const message = "Kiungo hiki ni cha mfumo wa zamani. Omba kiungo kipya kupitia MaarifaBooks.";
  const destination = next === "/auth/reset-password"
    ? "/auth/sahau-nenosiri"
    : "/ingia";
  return NextResponse.redirect(
    new URL(destination + "?error=" + encodeURIComponent(message), request.nextUrl.origin),
  );
}
