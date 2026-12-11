# MaarifaBooks Neon Functions (development branch)

These handlers are staged for the Neon development migration only. They are not deployed and are not wired into the application yet.

## Shared runtime variables

Neon injects `DATABASE_URL`. The SMS handlers need:
- `EHUB_API_ID`
- `EHUB_SECRET_KEY`
- `EHUB_OTP_SENDER_UUID`

Auth-aware handlers also need:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

## seller-phone-otp

Additional required variable:
- `OTP_HASH_SECRET` (new random secret; do not reuse or paste into chat)
- `APP_ORIGIN` (optional; defaults to the MaarifaBooks production origin)

Keeps Supabase Auth as the identity provider while reading and writing seller OTP/profile data in the Neon branch.

## notify-coupon-request

Sends the new coupon-request notification to the approved seller and customer. Uses the shared runtime variables.

## notify-customer-coupon

Checks the seller identity, fulfilled request, and coupon hash in Neon before sending the six-digit coupon by SMS. Uses the shared runtime variables.

## notify-admin-complaint

Additional required variable:
- `ADMIN_ALERT_PHONE` (admin notification destination; set securely, do not hardcode in source)

Validates the authenticated customer and ticket in Neon before notifying the administrator.

## Deployment guardrails

Do not deploy any handler until the secrets have been securely provisioned on the Neon development branch and the handler has been reviewed and runtime-tested. Do not change Supabase or Vercel production during this stage.
