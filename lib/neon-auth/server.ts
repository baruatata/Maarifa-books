import { createNeonAuth } from "@neon/auth/next/server";

/**
 * Neon Managed Auth server for the isolated migration branch.
 * Supabase Auth remains the active application identity provider until
 * email, phone-only, and legacy-account recovery paths are fully verified.
 */
export function getNeonAuth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET;

  if (!baseUrl || !cookieSecret) {
    throw new Error("Neon Auth is not configured for this deployment.");
  }

  return createNeonAuth({
    baseUrl,
    cookies: { secret: cookieSecret },
  });
}
