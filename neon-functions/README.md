# MaarifaBooks Neon Functions — Development only

The handlers below are maintained on `migration/neon-development`. Eleven functions were successfully deployed to the Neon Development branch `br-mute-mud-bdzr4gnx`. The application now routes its main coupon, complaint-admin, seller-approval, and ticket-response notification calls through a guarded Neon Function client. This is code integration only: runtime calls still require Preview environment configuration and explicit SMS enablement.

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

## Application integration — Development Preview only

The server-side client in `lib/neon-functions.ts` calls the Neon invocation URLs with the current Supabase Auth access token. Configure these URL variables in the **Vercel Preview environment only**:

| Environment variable | Neon Development function |
|---|---|
| `NEON_FUNCTION_NOTIFY_ADMIN_COMPLAINT_URL` | `notifyadmincomplaint` |
| `NEON_FUNCTION_NOTIFY_CUSTOMER_COUPON_URL` | `notifycustomercoupon` |
| `NEON_FUNCTION_NOTIFY_COUPON_REQUEST_URL` | `notifycouponreq` |
| `NEON_FUNCTION_NOTIFY_SELLER_APPROVAL_URL` | `notifysellerapproval` |
| `NEON_FUNCTION_NOTIFY_SELLER_APPLICATION_URL` | `notifysellerapp` |
| `NEON_FUNCTION_NOTIFY_CUSTOMER_TICKET_RESPONSE_URL` | `ticketresponsesms` |
| `NEXT_PUBLIC_NEON_FUNCTION_SELLER_PHONE_OTP_URL` | `sellerphoneotp` |
| `NEXT_PUBLIC_NEON_FUNCTION_ADMIN_SEND_SELLER_SMS_URL` | `adminsellersms` |

Copy each function's exact invocation URL from Neon Development. Do not use a Production branch URL.

**SMS safety switches:** keep `NEON_FUNCTIONS_SMS_ENABLED=false`, `NEXT_PUBLIC_NEON_FUNCTIONS_SMS_ENABLED=false`, and `EHUB_SMS_ENABLED=false` (or leave them unset) until a real test is explicitly approved. The app client refuses to call Neon SMS functions unless the first switch is exactly `true`; the legacy direct eHub helper also refuses to send unless the second switch is exactly `true`. No credentials belong in Git.

Current scope: complaint-admin alerts, coupon request notifications, coupon delivery, seller-approval notification, admin ticket-response notification, seller phone OTP, and admin bulk seller SMS use Neon Functions. Customer complaint-received SMS still uses the legacy eHub helper and is disabled by default. Seller application acknowledgement now calls the guarded Neon Function. Welcome SMS is not auto-triggered: it needs a verified-signup event and duplicate-send protection before being safely enabled. Supabase Auth remains the identity provider and its SMS hook has not been redirected.

## Build verification

All 12 staged function bundles passed the GitHub Actions Node.js 24 build and syntax checks. This confirms bundling and JavaScript syntax only; it does not confirm live function runtime, JWT, SMS, email, or Storage behavior. See [the CI run](https://github.com/baruatata/Maarifa-books/actions/runs/48702201207).

Before deployment, follow [SECRETS_SETUP.md](./SECRETS_SETUP.md) and [TEST_PLAN.md](./TEST_PLAN.md). The manually gated deployment workflow is staged under `.github/workflows/deploy-neon-functions-dev.yml` and targets only the Neon Development branch.

## Deployment guardrails

Do not deploy until secrets have been securely provisioned on the Neon **development** branch and every handler has passed runtime tests. Do not change Supabase, Vercel, or MaarifaBooks Production during this phase.
