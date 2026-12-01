# MaarifaBooks AI assistant setup

## What this adds
- A floating bilingual (Swahili/English) customer-help chat widget.
- A server-side Next.js route at `/api/maarifa-ai`.
- Gemini API requests are made from the server; the API key is never sent to the browser.
- The assistant uses verified basic marketplace guidance and hands customers to WhatsApp for account-specific or uncertain issues.

## Required Vercel Preview environment variables
Add these to the **maarifabooks** Vercel project, selecting **Preview** only:

- `GEMINI_API_KEY`: create a key in Google AI Studio at https://aistudio.google.com/app/apikey
- `GEMINI_MODEL`: optional; defaults to `gemini-3.8-flash`

Do not add the key with a `NEXT_PUBLIC_` prefix and do not commit the real key to GitHub. Do not add it to Production until the owner explicitly approves.

## Test
1. Deploy the branch `feature/maarifabooks-ai-chatbot` as a Vercel Preview.
2. Open the Preview URL on mobile and desktop.
3. Ask in Swahili: `Ninawezaje kununua kitabu?`
4. Ask in English: `How do I request a coupon?`
5. Confirm the assistant does not claim to verify payments or access private accounts.
6. Confirm the WhatsApp handoff opens +255717001506.

## Cost and privacy
Gemini offers a free tier for eligible models, but quotas and model availability can change. Free-tier prompts may be used by Google to improve its products. Review Google's current Gemini API pricing and terms before enabling this for public customer traffic. If the free quota is exhausted, the assistant returns a friendly retry message.

The current implementation does not connect to live book inventory, customer accounts, coupons, seller dashboards, or payment records. It must not be treated as proof of payment or a source of account-specific status.

## Rollout safety
This branch is separate from `main`. Do not merge or promote to Production without explicit owner approval.
