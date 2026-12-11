# MaarifaBooks Neon Functions — Development only

The source handlers below are staged on the Git branch `migration/neon-development`. They are **not deployed**, not connected to the app, and not configured with credentials.

## Neon deployment slug mapping

Neon function slugs must be lowercase alphanumeric only, maximum 20 characters. Use these slugs when deploying the folders:

| Source folder | Neon slug |
|---|---|
| `notify-coupon-request` | `notifycouponreq` |
| `seller-phone-otp` | `sellerphoneotp` |
| `notify-admin-complaint` | `notifyadmincomplaint` |
| `notify-customer-coupon` | `notifycustomercoupon` |
| `notify-seller-application` | `notifysellerapp` |
| `notify-seller-approval` | `notifysellerapproval` |
| `notify-customer-ticket-response` | `ticketresponsesms` |
| `admin-send-seller-sms` | `adminsellersms` |
| `auth-send-sms` | `authsendsms` |
| `ehub-sender-lookup` | `ehubsenderlookup` |
| `resend-test-email` | `resendtestemail` |
| `maarifa-welcome-sms` | `maariwelcome` |

## Shared runtime variables

Neon injects `DATABASE_URL`. SMS handlers use:
- `EHUB_API_ID`
- `EHUB_SECRET_KEY`
- `EHUB_OTP_SENDER_UUID`

Handlers that validate Supabase sessions also use:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

## Per-function variables

- `seller-phone-otp`: `OTP_HASH_SECRET` (generate a new random secret securely).
- `maarifa-welcome-sms`: `WELCOME_HOOK_SECRET` (a new random secret; update the caller to send it only after testing).
- `notify-admin-complaint`: `ADMIN_ALERT_PHONE` (admin destination; not hardcoded).
- `notify-seller-application` and `notify-seller-approval`: optional `MAKE_WEBHOOK_URL`; the webhook URL must be stored as a secret, not in source.
- Any handler that constructs site links may use `APP_ORIGIN`; defaults to `https://maarifabooks.vercel.app`.

## Important review notes

- `notify-customer-ticket-response` checks the ticket's SMS-consent flag and requires an approved Sender ID named `Maarifabook`.
- `admin-send-seller-sms` is restricted to admins and approved seller accounts; batch size is capped at 100.
- `notify-admin-complaint` uses `ADMIN_ALERT_PHONE` instead of embedding an admin phone number in code.
- `notify-seller-approval` reads the seller email from the Neon `profiles` row, avoiding the Supabase service-role key.
- `auth-send-sms` now verifies the signed Supabase Auth webhook with `standardwebhooks`, then checks duplicate phone ownership against Neon profiles before sending OTP. Required secret: `SEND_SMS_HOOK_SECRET`.
- `resend-test-email` is protected by an admin-role check and requires `RESEND_API_KEY`, `RESEND_TEST_TO`; optional `RESEND_FROM` defaults to Resend's onboarding sender.
- `ehub-sender-lookup` is restricted to admins and queries the eHub sender list. Its current lookup term remains `Youflix`, matching the existing sender configuration.
- `maarifa-welcome-sms` now validates a dedicated `WELCOME_HOOK_SECRET` and checks that the Neon profile exists before sending. Its calling trigger must be redirected only after a successful development test.
- `auth-send-email` remains on the existing Supabase Auth hook because it does not query the database; moving it is not required for the database cutover.

## Build verification

All 12 staged function bundles passed the GitHub Actions Node.js 24 build and syntax checks. This confirms bundling and JavaScript syntax only; it does not confirm live function runtime, JWT, SMS, email, or Storage behavior. See [the CI run](https://github.com/baruatata/Maarifa-books/actions/runs/48702201207).

Before deployment, follow [SECRETS_SETUP.md](./SECRETS_SETUP.md) and [TEST_PLAN.md](./TEST_PLAN.md). The manually gated deployment workflow is staged under `.github/workflows/deploy-neon-functions-dev.yml` and targets only the Neon Development branch.

## Deployment guardrails

Do not deploy until secrets have been securely provisioned on the Neon **development** branch and every handler has passed runtime tests. Do not change Supabase, Vercel, or MaarifaBooks Production during this phase.
