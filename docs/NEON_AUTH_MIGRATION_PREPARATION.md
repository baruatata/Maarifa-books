# MaarifaBooks — Neon Auth Migration Preparation

Status date: 2026-12-14  
Target: Neon Development branch only  
Repository branch: `migration/neon-development`

## Safety rules

- Keep Supabase Auth enabled as the active sign-in provider until every existing user has a verified Neon sign-in path.
- Do not change Vercel Production environment variables, Production database, Production auth settings, or Production deployment as part of this work.
- Do not send password-reset emails, OTP SMS, or other customer messages without a separate explicit approval.
- Do not delete Supabase users, identities, sessions, or source data.
- All implementation changes must be committed to this GitHub branch first. Preview deployment requires separate approval.

## Verified application facts

- The app currently uses Next.js `^15.5.3`, React 19, `@supabase/ssr`, and `@supabase/supabase-js`.
- Sign-up and email/password sign-in are implemented in `app/auth/actions.ts`.
- Customer phone-first sign-up/sign-in uses Supabase SMS OTP in `components/customer-phone-auth.tsx`.
- Password recovery and password updates currently use Supabase Auth.
- `middleware.ts` refreshes Supabase claims; `app/layout.tsx` reads Supabase claims to determine the current user and role.
- The browser and server Supabase client wrappers route database table/RPC calls to Neon Data API in the migration Preview when configured, while keeping Supabase Auth, Storage, and Functions available.
- The current account inventory has 15 legacy users: 5 have email accounts already provisioned in Neon Auth; 3 are phone-only; 7 have neither email nor phone. Two of the five email-capable users also have a phone number.
- Supabase password hashes cannot be imported into Managed Neon Auth. The five provisioned Neon email users must establish a new password through Neon Auth recovery.
- Managed Neon Auth phone-number support is not equivalent to the current phone-first Supabase OTP flow: existing users can link a number, but phone-first account creation is not supported. Do not remove the current customer phone flow until a supported replacement is proven.

## Compatibility blocker

The installed app is Next.js 15.5.3. The current Neon Auth Next.js server integration documents a Next.js peer requirement of `>=16.0.0`. Therefore, do not add `@neon/auth/next/server` to the current app or replace the middleware until a controlled Next.js 16 compatibility branch passes a clean build and route tests.

A Next.js upgrade is a prerequisite to using Neon's documented server-side Auth handler/middleware path. It must be isolated and tested; it is not a Production upgrade.

## Prepared migration architecture

### Phase A — preserve current access (current state)

1. Supabase Auth remains the active identity provider for all current sign-in and recovery flows.
2. Neon Development remains the target database and contains the legacy identity mapping.
3. Keep the legacy UUID mapping so existing profile, seller, coupon, and ownership foreign keys do not silently change.
4. Keep the current Supabase phone OTP route working until a replacement supports the required phone-first customer journey.

### Phase B — compatibility and isolated Neon Auth implementation

1. Create a dedicated follow-up branch from `migration/neon-development` for the Next.js 16 compatibility test.
2. Upgrade Next.js and the matching ESLint config together; run install, lint, type-check, and production build. Resolve breaking changes before adding auth.
3. Add the documented Neon Auth server handler and browser client on Development only.
4. Configure the Neon Data API / JWT verification to accept the Neon Auth JWKS for this branch, and verify the `auth.uid()` legacy-ID bridge using a real Neon Auth session token. A SQL-only simulated claim test is not sufficient.
5. Add a feature-flagged email sign-in path for the five already-provisioned email identities. Keep the existing Supabase path as the fallback.
6. Link a migrated Neon user to its legacy UUID only through the existing migration map after verified identity; never match accounts by display name or unverified contact data.
7. Keep customer phone OTP on Supabase while Managed Neon Auth cannot reproduce phone-first signup. Do not merge phone-only users into email accounts without verified proof of ownership.

### Phase C — user recovery and role/ownership verification

- Email users: issue Neon password setup/recovery only after explicit authorization to send emails; test the complete link on Preview.
- Phone-only users: retain Supabase phone OTP until a supported Neon-compatible phone-first provider and SMS delivery path are implemented and tested.
- Users without a verified contact method: require an admin-assisted identity verification process before linking. Do not guess or create duplicate accounts.
- Test buyer, seller, and admin role reads; seller approval; protected routes; profile edits; book ownership; coupon requests; and sign-out/session restoration.
- Test invalid credentials, expired recovery links, missing profiles, and attempts to access another user's records.

### Phase D — controlled cutover (not authorized yet)

Only after all cohorts have working recovery and every test passes:
1. Prepare a written cutover and rollback checklist.
2. Request explicit approval for a Preview deployment and user testing.
3. Request separate explicit approval before any Production configuration or deployment change.
4. Keep Supabase Auth and source records intact through a defined rollback window. Disable or remove nothing until the owner explicitly approves it.

## Current completion gates

- [x] Inventory existing auth flows and current framework version.
- [x] Preserve Supabase Auth as active provider.
- [x] Provision the five email identities in Neon Development.
- [x] Record legacy identity mapping for the existing 15 accounts.
- [x] Next.js 16 compatibility branch and clean GitHub Actions build.
- [ ] Neon Auth browser client and feature-flagged sign-in UI implemented (server handler is prepared; not yet enabled in UI).
- [ ] Real Neon Auth JWT tested against Neon Data API and legacy UUID mapping.
- [ ] Email recovery tested with explicit send authorization.
- [ ] Phone-only and no-contact user recovery paths resolved.
- [ ] End-to-end role, RLS, and application workflow tests passed.
- [ ] Owner-approved Preview deployment and acceptance.
- [ ] Separate owner-approved Production cutover.

## Non-goals

This preparation does not migrate or delete the Supabase Auth source users, does not send customer communications, does not change Production, and does not deploy a Preview.


## Compatibility branch work (2026-12-14)

A separate branch `migration/neon-auth-next16-compat` has been created from the Development migration branch. The following isolated compatibility preparation is committed there:

- Updated the framework packages to Next.js `16.5.1` and `eslint-config-next` `16.5.1`.
- Updated React and React DOM to `19.3.1`, with matching React type packages.
- Added `@neon/auth` `0.8.2` as a dependency for the next implementation phase.
- Replaced the Next.js 15 `middleware.ts` convention with Next.js 16 `proxy.ts`, preserving the existing Supabase cookie/session refresh behavior. This does not change the identity provider.
- Added a branch-specific GitHub Actions build workflow, `.github/workflows/build-neon-auth-next16.yml`, which checks out only this compatibility branch and runs install/build on Node 22.

**Verification status (2026-12-14):** GitHub Actions run `49167914756` completed successfully for commit `31e1a6c18386a7832eb8ba5e0935f2a48f59b1a2`; both dependency installation and `next build` passed. A Neon Auth server wrapper and `/api/auth/[...path]` handler were subsequently added on this isolated branch (commits `44ab18e` and `f86ce69`). The route returns HTTP 503 until `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET` are configured for the deployment. GitHub Actions run `49168376789` passed after the route-context fix; run `49168483640` also passed after adding the browser client. The browser client is now prepared in `lib/neon-auth/client.ts`; it is not yet used by the sign-in UI. The API route and browser client have passed the branch build but have not yet been runtime-tested against a deployed Preview. Existing Supabase sign-in, customer phone OTP, password recovery, and database identity bridge remain the active application flows. No customer communication or deployment has occurred.


## Neon Auth server endpoint preparation (2026-12-14)

- Added `lib/neon-auth/server.ts` using the documented `createNeonAuth` Next.js server integration.
- Added `app/api/auth/[...path]/route.ts` forwarding GET, POST, PUT, DELETE, and PATCH (including Next.js 16 route context) to the Managed Auth handler.
- Added `lib/neon-auth/client.ts` with the documented same-origin `createAuthClient()` browser client; existing UI still uses Supabase.
- The endpoint fails closed with HTTP 503 when the two required Neon Auth application environment variables are absent; it does not silently fall back to Supabase or alter the current login UI.
- Neon Development Auth configuration was inspected: email/password signup is enabled, email verification is currently not required, trusted origins include the MaarifaBooks production and migration Preview origins, and the phone-number plugin and webhook are disabled.
- Critical limitation remains: the Managed phone-number plugin is not configured and does not support phone-first signup. The current customer OTP flow must remain on Supabase.
- Next checks: verify Neon Data API accepts a real Neon Auth JWT with the legacy UUID mapping, then build an email-only sign-in test UI behind a feature flag. No Preview deployment is authorized or performed.


## Data API identity-provider finding (2026-12-14)

Read-only inspection of Neon Development Data API confirms it currently trusts the Supabase Auth JWKS (`https://qsbyvztxrlnpujjakrfh.supabase.co/auth/v1/.well-known/jwks.json`) with audience `authenticated`. This is intentional for the migration Preview database client, which still sends Supabase sessions. Switching this single Data API configuration to Neon Auth now would reject the existing Supabase sessions and could break the current Preview app's database access. Therefore the Data API provider was not changed. A real dual-provider strategy is required before Neon Auth UI can access Neon-backed tables (for example, a separately authorized server-side data path or a coordinated Preview-only identity cutover with rollback). The `auth.uid()` legacy mapping SQL test remains simulated; a real Neon JWT/RLS test is still outstanding.
