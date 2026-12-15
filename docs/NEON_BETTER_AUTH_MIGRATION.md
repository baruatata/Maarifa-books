# MaarifaBooks: Neon + self-hosted Better Auth migration

## Safety boundary

- This work is isolated on Git branch `migration/neon-better-auth` and Neon branch `maarifabooks-live-candidate`.
- Supabase Auth remains the active provider for the existing website.
- No Production environment variables, Production database branch, customer sessions, or SMS delivery are changed by this work.
- Do not switch the Neon Data API JWKS provider until Better Auth JWT issuance and every RLS policy have been tested together.

## Why self-hosted Better Auth

MaarifaBooks customer self-service requires phone-first registration using eHub OTP. Neon Managed Better Auth's Phone Number plugin supports OTP sign-in for existing linked phone accounts, but does not provide phone-first registration. Self-hosted Better Auth's Phone Number plugin supports `signUpOnVerification`, allowing a customer account to be created only after the phone OTP is verified.

## Current implementation in this branch

- Better Auth 1.7.30, PostgreSQL adapter, isolated `better_auth` schema.
- UUID user IDs to remain compatible with the existing `public.profiles.id` and `auth.uid()` UUID contract.
- Phone Number plugin configured for 6-digit, encrypted, five-minute OTPs and phone-first sign-up.
- JWT plugin configured to issue the Postgres Data API role claim `authenticated`; user identity remains the UUID subject.
- A database hook creates a buyer profile after a new Better Auth user is created.
- A dedicated candidate Neon Function now accepts authenticated Better Auth OTP and internal notification requests; eHub delivery remains disabled by an explicit function-side lock. No real SMS has been sent.

## Legacy identity import status

- 8 eligible identities have been copied into the isolated Better Auth schema using their existing UUIDs. The migration map now links all 8 UUIDs to Better Auth: 7 are marked `created`, and 1 unverified phone account remains `phone_link_required`.
- 5 email identities have their existing bcrypt password hashes copied into Better Auth credential accounts; Better Auth is configured to verify the compatible bcrypt hashes. Passwords themselves were never accessed or exposed.
- 3 phone identities have been imported. 2 previously verified phone numbers retain their verified status; the remaining number must complete OTP verification.
- 7 blocked identities were deliberately not imported. Their profiles and marketplace records remain preserved in Neon, but login stays blocked until an administrator verifies ownership.
- Existing profile, book, order and coupon records were not rewritten. Password hashes were transferred directly from the source database to the isolated Neon candidate and were not printed in tool output, logs, or chat. No SMS/email was sent.

## Required before cutover

1. Deploy and test the isolated Better Auth schema and API in Preview.
2. Implement an eHub OTP delivery function with replay protection, request authentication, rate limits, and idempotency. Test without sending real SMS first; real OTP test requires explicit approval.
3. Reconcile the imported legacy identities against source records. The 5 bcrypt hashes must pass sign-in verification tests before being marked complete; the 3 phone accounts must complete OTP linking where required; duplicate/blocked identities require manual verification.
4. Verify the Better Auth verification and password-reset email templates through the existing Make/Gmail delivery route. No email has been sent as part of migration testing.
5. Continue migrating the final compatibility paths. This branch now routes email login/signup/reset, customer OTP, seller OTP, anonymous buyer sessions, guest-history linking, storage API session checks, dashboard identity checks, book purchase/coupon redemption identity, admin seller creation, seller applications, and operational SMS notifications through Better Auth/Neon. The old Supabase callback route and session fallback remain only for legacy links and rollback. The Data API still uses the legacy JWT provider and Better Auth Data API tokens are intentionally gated off until the JWKS provider is switched.
6. Deploy an authorized Preview so Better Auth can initialize its JWKS, then register that JWKS with the candidate Neon Data API and test actual JWT requests. SQL-level RLS checks have been run for buyer, seller, and admin identities; anonymous table access remains restricted as expected.
7. Database row counts were compared across all 19 shared public tables: counts match, except the Neon candidate has one additional consent record. All 31 source book-files objects are present in the candidate storage bucket, with one additional candidate avatar. Candidate storage read/write credentials are configured. Active application SMS notifications now use the authenticated internal Neon SMS function; the 10 older Supabase-dependent notification/auth functions remain deployed for rollback but are no longer called by the migrated app paths. Continue endpoint-level upload/download/delete tests.
8. Run the complete Preview acceptance suite after explicit Preview authorization, then prepare a rollback plan and reconcile data written during the migration window.
9. Vercel Preview-only environment variables for the candidate Neon database, catalog reader, storage, Better Auth, email webhook, and function URLs are configured. The old Neon Managed Auth experiment is explicitly disabled. SMS and Better Auth Data API JWT flags remain off. Production secrets and deployment configuration remain untouched. Only after the owner authorizes the final cutover may Production be updated. Never disable Supabase until Production acceptance and rollback readiness are confirmed.

## Important account cohorts

The current migration map contains 15 legacy identities: 5 email accounts have bcrypt hashes imported pending sign-in tests, 3 phone accounts require verified phone linking as appropriate, and 7 are blocked pending identity review. Do not merge or delete these records automatically.


## Compatibility and current verification boundary

- Active app and component code no longer calls Supabase Auth for normal sign-in, sign-up, OTP, password reset, guest coupon redemption, seller application, admin seller creation, or the migrated notification paths.
- The legacy Supabase OAuth/email callback and the root-layout/proxy fallback remain temporarily for old links and rollback; they must be removed only after the migration acceptance window.
- The former Neon Managed Auth test route is disabled in the candidate Preview environment.
- The candidate Better Auth password hashes are preserved, but original-password login has not yet been tested in a running Preview.
- No Preview deployment has been created for this branch, no real SMS or email has been sent, and Production remains unchanged.


## Latest verified checkpoint

- GitHub Actions build for the isolated migration branch passed on commit `a6a36e4f459aa89324cef5168c1dfc7434aa8efe`.
- All 23 public tables on the candidate have RLS enabled. Internal migration, webhook and SMS ledgers are RLS-protected and not granted to anonymous/authenticated Data API roles.
- Candidate Data API aggregates are disabled; only the `public` schema is exposed and OpenAPI is disabled.
- The Data API still trusts the legacy Supabase JWKS. The Better Auth JWT provider switch and end-to-end JWT/RLS tests are pending Preview.
