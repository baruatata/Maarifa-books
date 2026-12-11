# MaarifaBooks Neon Development Function Test Plan

Run only against the Neon development branch. Use dedicated test accounts and test phone numbers. Do not send production customer SMS.

## Pre-deployment checks
- Provision each function's required environment variables in Neon Development secrets.
- Confirm the branch Data API still trusts Supabase Auth JWKS.
- Confirm DATABASE_URL is injected at runtime.
- Confirm all function slugs are lowercase alphanumeric and at most 20 characters.
- Run a JavaScript syntax/build check for every index.mjs.
- Confirm the eHub sender UUID is the approved sender configured for the test account.
- Keep Make webhook URL, Supabase service-role key, Resend key, hook secrets and eHub credentials out of Git.

## Function tests
- notifycouponreq: authenticated customer creates a request; approved seller receives one SMS and notifications; invalid owner/request is rejected.
- sellerphoneotp: send OTP, reject repeat send inside cooldown, reject wrong/expired OTP, accept correct OTP once, reject replay.
- notifyadmincomplaint: buyer-owned recent ticket sends admin alert; wrong owner, old ticket, and non-buyer are rejected.
- notifycustomercoupon: seller can send only the matching six-digit coupon for their fulfilled request; wrong seller/hash/status is rejected.
- notifysellerapp: pending application sends one acknowledgement SMS; missing/past status is rejected.
- notifysellerapproval: only admin can send approval SMS and only for approved seller.
- ticketresponsesms: only admin; no SMS is sent without customer consent; approved sender lookup and message validation work.
- adminsellersms: only admin; only approved sellers; batch maximum 100; partial provider failures are reported accurately.
- authsendsms: invalid Standard Webhooks signature is rejected; duplicate phone ownership is rejected; valid signed OTP event sends SMS.
- ehubsenderlookup: only admin can query sender IDs; no API secrets or phone numbers are returned.
- resendtestemail: only admin; sends only to configured test recipient; missing key/recipient returns a safe error.
- maariwelcome: invalid welcome-hook secret is rejected; valid secret requires an existing Neon profile and sends a welcome SMS.

## Integration and cutover checks
- Update the Supabase Auth SMS hook URL only after the Neon auth hook passes signature verification and eHub delivery tests.
- Update the welcome-SMS caller only after the Neon welcome hook passes its secret-validation test.
- Keep Supabase Auth email hook on Supabase while it remains independent of the database.
- Refactor application calls and all Edge Function invocations together to prevent split-brain writes.
- Verify real Supabase JWTs against Neon Data API and confirm RLS for anon, buyer, seller, and admin roles.
- Verify Storage files and signed-access checks before changing any book-file URL.
- Do not cut over Production without explicit user approval.