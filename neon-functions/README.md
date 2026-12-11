# MaarifaBooks Neon Functions (development branch)

These handlers are staged for the Neon development migration only. They are not deployed and are not wired into the application yet.

## seller-phone-otp

Required runtime variables:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `OTP_HASH_SECRET` (new random secret; do not reuse or paste into chat)
- `EHUB_API_ID`
- `EHUB_SECRET_KEY`
- `EHUB_OTP_SENDER_UUID`
- `APP_ORIGIN` (optional; defaults to the MaarifaBooks production origin)

Neon injects `DATABASE_URL`. This function keeps Supabase Auth as the identity provider while reading and writing seller OTP/profile data in the Neon branch.

## notify-coupon-request

Required runtime variables:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `EHUB_API_ID`
- `EHUB_SECRET_KEY`
- `EHUB_OTP_SENDER_UUID`

Neon injects `DATABASE_URL`.

Do not deploy either function until the secrets have been securely provisioned on the development branch and the handler has been reviewed/tested. Do not change Supabase or Vercel production during this stage.
