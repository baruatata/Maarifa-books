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
- OTP delivery is deliberately disabled until a dedicated, authenticated Neon Function is deployed. No SMS is sent by this configuration.

## Legacy identity import status

- 8 eligible identities have been copied into the isolated Better Auth schema using their existing UUIDs.
- 5 email identities have credential accounts with no imported password hash; each must complete a secure password reset before password sign-in.
- 3 phone identities have been imported. Only phone numbers already confirmed by the legacy provider were marked verified; the remaining number must complete OTP linking.
- 7 blocked identities were deliberately not imported.
- Existing profile, book, order and coupon records were not rewritten. No password hashes were read or copied, and no SMS/email was sent.

## Required before cutover

1. Deploy and test the isolated Better Auth schema and API in Preview.
2. Implement an eHub OTP delivery function with replay protection, request authentication, rate limits, and idempotency. Test without sending real SMS first; real OTP test requires explicit approval.
3. Import existing eligible users by preserving their legacy UUIDs. Do not copy password hashes into logs or chat. Users requiring password reset must complete a secure reset; duplicate/blocked identities require manual verification.
4. Add email verification and password-reset delivery through the approved Resend integration.
5. Update the app's server/client auth adapter and every auth-dependent route/action/component. Verify login, logout, customer OTP, seller OTP, account linking, profile, admin role checks, coupon requests, notifications, and reader access.
6. Register Better Auth's JWKS with the candidate Neon Data API and test all RLS policies as anonymous, buyer, seller, and admin. Preserve the legacy UUID mapping for existing rows.
7. Verify book files and covers, all 11 Neon Functions, SMS delivery, and storage upload/download/delete flows.
8. Run the complete Preview acceptance suite, then prepare a rollback plan and reconcile data written during the migration window.
9. Only after the owner authorizes the final cutover, update Production secrets and deployment configuration. Never disable Supabase until Production acceptance and rollback readiness are confirmed.

## Important account cohorts

The current migration map contains 15 legacy identities: 5 require password reset, 3 require verified phone linking, and 7 are blocked pending identity review. Do not merge or delete these records automatically.
