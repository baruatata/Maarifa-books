# Secure setup for Neon Development Functions

These values must be added as GitHub Actions repository secrets before the manually gated deployment workflow can run. Never put secret values in Git, issue comments, or ChatGPT messages.

Open the repository's Actions secrets page:
https://github.com/baruatata/Maarifa-books/settings/secrets/actions

## Required secrets

| Secret name | Source / purpose |
|---|---|
| `NEON_API_KEY` | Neon Console API key with permission to deploy functions to this project. Use a restricted key if available. |
| `SUPABASE_URL` | Supabase project URL for the existing Auth identity provider. |
| `SUPABASE_ANON_KEY` | Supabase publishable/anon key used to validate existing user sessions. |
| `EHUB_API_ID` | eHub account API ID. |
| `EHUB_SECRET_KEY` | eHub signing secret. |
| `EHUB_OTP_SENDER_UUID` | Approved eHub sender UUID used by OTP and customer/seller notifications. |
| `SEND_SMS_HOOK_SECRET` | Existing Supabase Auth Send SMS Hook secret; the Neon handler verifies the signed Supabase webhook. |
| `OTP_HASH_SECRET` | A newly generated, high-entropy random secret used to hash seller phone verification OTPs. |
| `WELCOME_HOOK_SECRET` | A separate newly generated, high-entropy random secret for the welcome-SMS caller. |
| `ADMIN_ALERT_PHONE` | Admin SMS destination in international format, e.g. 2557XXXXXXXX. |
| `RESEND_API_KEY` | Resend API key for the admin-only test-email function. |
| `RESEND_TEST_TO` | Approved test inbox for Resend test messages. |

## Optional secrets

- `MAKE_WEBHOOK_URL`: existing Make webhook used by seller application and approval email notifications.
- `RESEND_FROM`: verified Resend sender address. If omitted, the test function uses Resend's onboarding sender, which may not match the MaarifaBooks sender display.

## Important

- Copy existing provider secrets directly from their provider dashboards into GitHub Actions secrets. Do not paste them into chat.
- Do not change the Supabase Auth SMS Hook URL yet. First deploy and test the Neon handler, then update the hook as a separate, deliberate step.
- The Neon Development database is the only target in the staged deploy workflow. Production branches and the live Vercel site are not targets.
- `notify-seller-approval` reads the email from the Neon profile table; it does not require a Supabase service-role key.
- The 12 staged functions passed the Node.js 24 bundle and syntax CI checks. This is not yet a live runtime, authentication, eHub, or Resend delivery test.