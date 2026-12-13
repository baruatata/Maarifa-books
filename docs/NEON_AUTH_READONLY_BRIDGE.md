# Neon Auth read-only profile bridge

Status: implementation prepared on `migration/neon-auth-next16-compat`  
Scope: Development / Preview only. No deployment has been performed.

## Why this bridge exists

The Neon Development Data API currently verifies Supabase Auth JWTs. Neon Data API configuration accepts one authentication provider at a time. Switching that provider to Neon Auth before the rest of the application is migrated would break database requests made with existing Supabase sessions.

This bridge tests a separate, server-side path without changing the Data API provider:

1. The browser signs in to Neon Managed Auth on the isolated migration branch.
2. The Next.js route calls the Managed Auth server SDK to validate the server session.
3. The route takes the Neon user ID only from that validated session.
4. A server-only helper performs one parameterized, read-only lookup joining `auth_migration_map` to `profiles`.
5. The response contains only the mapped profile ID, display name, role, and migration status. It does not return email, phone, password data, tokens, or arbitrary database rows.

## Required environment variable

Set `NEON_AUTH_READONLY_DATABASE_URL` only in the migration Preview environment after creating a dedicated database credential with SELECT-only access to:

- `public.auth_migration_map`
- `public.profiles`

Do not use a browser-exposed `NEXT_PUBLIC_*` variable. Do not reuse a superuser credential if a restricted role can be created. The route has no caller-controlled SQL, table name, or user ID.

The credential must be able to read the mapped profile row. If row-level security prevents the restricted role from reading these rows, do not bypass RLS casually; stop and design a narrowly scoped database function or policy with a security review.

## Endpoint

`GET /api/neon-auth/profile`

Expected outcomes:

- `200`: a valid Neon Auth session has a matching legacy profile.
- `401`: no valid Neon Auth session.
- `403`: the signed-in Neon user has no verified legacy mapping.
- `503`: the read-only database connection is not configured or unavailable.

All responses use `Cache-Control: no-store`. Database errors are not exposed to the browser.

## What this does not do

- It does not switch Neon Data API from Supabase Auth to Neon Auth.
- It does not replace the current Supabase login, phone OTP, password recovery, or app-wide database client.
- It does not create, merge, or mark migrated accounts complete.
- It does not send email or SMS.
- It does not change Supabase or Neon Production.
- It does not deploy Preview or Production.

## Verification required before wider use

1. Configure the restricted read-only credential in Preview only.
2. Deploy Preview only after the owner explicitly approves it.
3. Sign in as one of the five migrated email identities and call the endpoint.
4. Confirm the returned legacy profile ID and role match the expected account.
5. Confirm a signed-out request returns 401.
6. Confirm a Neon account without a mapping returns 403.
7. Confirm the endpoint cannot be used to query another user's profile.
8. Test the existing Supabase login and phone OTP separately to ensure they remain unaffected.

Only after these tests should this pattern be extended to additional server-side data operations. It is not a full auth cutover.
