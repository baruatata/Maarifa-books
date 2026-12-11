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
- `notify-admin-complaint`: `ADMIN_ALERT_PHONE` (admin destination; not hardcoded).
- `notify-seller-application` and `notify-seller-approval`: optional `MAKE_WEBHOOK_URL`; the webhook URL must be stored as a secret, not in source.
- Any handler that constructs site links may use `APP_ORIGIN`; defaults to `https://maarifabooks.vercel.app`.

## Important review notes

- `notify-customer-ticket-response` checks the ticket's SMS-consent flag and requires an approved Sender ID named `Maarifabook`.
- `admin-send-seller-sms` is restricted to admins and approved seller accounts; batch size is capped at 100.
- `notify-admin-complaint` uses `ADMIN_ALERT_PHONE` instead of embedding an admin phone number in code.
- `notify-seller-approval` uses Supabase service-role access only for reading the invited seller's email. Keep that credential in Neon Function secrets, never in Git.
- The two auth hook handlers (`auth-send-sms`, `auth-send-email`) and the welcome-SMS flow still need separate migration and signature-verification review.
- The remaining helper functions (`ehub-sender-lookup`, `resend-test-email`) need review; the test-email handler must be protected by admin authentication before any migration.

## Deployment guardrails

Do not deploy until secrets have been securely provisioned on the Neon **development** branch and every handler has passed runtime tests. Do not change Supabase, Vercel, or MaarifaBooks Production during this phase.
