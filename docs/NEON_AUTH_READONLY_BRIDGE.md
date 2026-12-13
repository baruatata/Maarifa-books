# Neon Auth read-only profile bridge

Status: implemented on `migration/neon-auth-next16-compat`  
Scope: Neon Development and Vercel Preview for this branch only. No deployment has been performed.

## Why this bridge exists

The Neon Development Data API currently verifies Supabase Auth JWTs. Neon Data API configuration accepts one authentication provider at a time. Switching that provider to Neon Auth before the rest of the application is migrated would break database requests made with existing Supabase sessions.

This bridge tests a separate, server-side path without changing the Data API provider:

1. The Next.js route validates the server-managed Neon Auth session.
2. The route takes the Neon user ID only from that validated session.
3. A server-only helper calls one parameterized function in the dedicated `auth_bridge` schema.
4. That function returns only the mapped profile ID, display name, role, and migration status.
5. The database login used by the application cannot SELECT from `public.profiles` or other public tables.

## Database security setup

On Neon Development branch `maarifabooks-development`:

- Created schema `auth_bridge`.
- Created SECURITY DEFINER function `auth_bridge.get_profile_for_neon_auth(text)` with a fixed safe search path and a single mapped-user lookup.
- Revoked function execution from PUBLIC.
- Created role `neon_auth_profile_reader` with read-only access scoped to `auth_bridge`.
- Granted only schema usage and execution of that one function to the role.
- Verified the role can call the profile function.
- Verified direct SELECT from `public.profiles` is denied.

The generated role password is stored only in Vercel's encrypted environment-variable store; it is not placed in source control or browser code.

## Vercel environment variable

`NEON_AUTH_READONLY_DATABASE_URL` is configured as a sensitive secret for:

- Target: Preview only
- Git branch: `migration/neon-auth-next16-compat`
- Production: excluded

Do not copy this value into chat, source code, client-side variables, or logs.

## Endpoint

`GET /api/neon-auth/profile`

Expected outcomes:

- `200`: a valid Neon Auth session has a matching legacy profile.
- `401`: no valid Neon Auth session.
- `403`: the signed-in Neon user has no matching legacy profile.
- `503`: the database connection is not configured or unavailable.

All responses use `Cache-Control: no-store`. Database errors are not exposed to the browser.

## What this does not do

- It does not switch Neon Data API from Supabase Auth to Neon Auth.
- It does not replace the current Supabase login, phone OTP, password recovery, or app-wide database client.
- It does not create, merge, or mark migrated accounts complete.
- It does not send email or SMS.
- It does not change Supabase or Neon Production.
- It does not deploy Preview or Production.

## Verification still required

1. Build the latest branch successfully.
2. Obtain explicit owner approval before deploying Preview.
3. Sign in as one of the migrated email identities and call the endpoint.
4. Confirm the returned legacy profile ID and role match the expected account.
5. Confirm a signed-out request returns 401.
6. Confirm a Neon account without a mapping returns 403.
7. Confirm the endpoint cannot be used to query another user's profile.
8. Test the existing Supabase login and phone OTP separately to ensure they remain unaffected.

This is a safe profile bridge, not a full auth cutover.
