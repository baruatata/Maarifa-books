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
- A dedicated candidate Neon Function now accepts authenticated Better Auth OTP delivery requests; eHub delivery remains disabled by an explicit server and Preview environment lock. No real SMS has been sent.

## Legacy identity import status

- 8 eligible identities have been copied into the isolated Better Auth schema using their existing UUIDs.
- 5 email identities have their existing bcrypt password hashes copied into Better Auth credential accounts; Better Auth is configured to verify the compatible bcrypt hashes. Passwords themselves were never accessed or exposed.
- 3 phone identities have been imported. Only phone numbers already confirmed by the legacy provider were marked verified; the remaining number must complete OTP linking.
- 7 blocked identities were deliberately not imported.
- Existing profile, book, order and coupon records were not rewritten. Password hashes were transferred directly from the source database to the isolated Neon candidate and were not printed in tool output, logs, or chat. No SMS/email was sent.

## Required before cutover

1. Deploy and test the isolated Better Auth schema and API in Preview.
2. Implement an eHub OTP delivery function with replay protection, request authentication, rate limits, and idempotency. Test without sending real SMS first; real OTP test requires explicit approval.
3. Reconcile the imported legacy identities against source records. The 5 bcrypt hashes must pass sign-in verification tests before being marked complete; the 3 phone accounts must complete OTP linking where required; duplicate/blocked identities require manual verification.
4. Verify the Better Auth verification and password-reset email templates through the existing Make/Gmail delivery route. No email has been sent as part of migration testing.
5. Continue migrating all remaining Supabase Auth dependencies. This branch now routes email login/signup/reset, customer OTP, seller OTP, storage API session checks, core dashboard identity checks, book purchase/coupon redemption identity, and admin seller creation through Better Auth. The Data API still uses the legacy JWT provider and Better Auth Data API tokens are intentionally gated off until the JWKS provider is switched.
6. Deploy an authorized Preview so Better Auth can initialize its JWKS, then register that JWKS with the candidate Neon Data API and test actual JWT requests. SQL-level RLS checks have been run for buyer, seller, and admin identities; anonymous table access remains restricted as expected.
7. Database row counts were compared across all 19 shared public tables: counts match, except the Neon candidate has one additional consent record. All 31 source book-files objects are present in the candidate storage bucket, with one additional candidate avatar. Candidate storage read/write credentials are configured. Continue endpoint-level upload/download/delete tests. The candidate has 11 Neon Functions; several notification functions still validate Supabase Auth and must be migrated before cutover.
8. Run the complete Preview acceptance suite after explicit Preview authorization, then prepare a rollback plan and reconcile data written during the migration window.
9. Vercel Preview-only environment variables for the candidate Neon database, catalog reader, storage, Better Auth, email webhook, and function URLs are configured. Production secrets and deployment configuration remain untouched. Only after the owner authorizes the final cutover may Production be updated. Never disable Supabase until Production acceptance and rollback readiness are confirmed.

## Important account cohorts

The current migration map contains 15 legacy identities: 5 email accounts have bcrypt hashes imported pending sign-in tests, 3 phone accounts require verified phone linking as appropriate, and 7 are blocked pending identity review. Do not merge or delete these records automatically.
