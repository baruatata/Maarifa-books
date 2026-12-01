# MaarifaBooks AI assistant setup

## Architecture
- A floating bilingual (Swahili/English) customer-help chat widget.
- A server-side Next.js route at `/api/maarifa-ai`.
- Common questions (buying books, coupon requests, author/seller onboarding, free samples, audiobook guidance, and usage guide) are answered locally from verified website content. Seller/service intent is checked before book discovery so an author asking to sell books is not mistakenly treated as a book search. These replies do not call an AI provider and do not require an API key.
- Book-discovery questions query the live `books` table for approved books, newest first, and return signed cover-image URLs from the `book-files` storage bucket. The chat displays real cover images, title, author, category, format, description, price, and a link to each book page. Search tokenizes Swahili/English titles and ranks title matches ahead of author/category matches. Generic requests such as “Nipe vitabu vilivyopo” show the latest approved catalogue items. Signed cover URLs expire after one hour.
- The system prompt documents the actual home catalogue, search/category filters, PDF/EPUB/audiobook formats, free vs paid books, buyer purchase/coupon steps, seller application and dashboard, customer account/self-service, free library, audiobook chapter controls and upload constraints, navigation, and human support. Answers must not invent live inventory or account/payment status.
- Less common questions can use Groq through a server-side API key. If Groq is unavailable or not configured, the assistant falls back to a safe local answer and WhatsApp handoff.
- Gemini is no longer used by this Preview implementation.

## Optional Vercel Preview environment variables
Add these to the **maarifabooks** Vercel project, selecting **Preview** only:

- `GROQ_API_KEY`: create a key at https://console.groq.com/keys
- `GROQ_MODEL`: optional; defaults to `openai/gpt-oss-20b`

Never use a `NEXT_PUBLIC_` prefix and never commit the real key to GitHub. Do not add these variables to Production until the owner explicitly approves. The local FAQ and WhatsApp fallback work without a Groq key.

## Test
1. Deploy the branch `feature/maarifabooks-ai-chatbot` as a Vercel Preview.
2. Ask: `Ninawezaje kununua kitabu?`
3. Ask: `Ninaombaje coupon?`
4. Ask a question outside the FAQ to test Groq (only if `GROQ_API_KEY` is configured).
5. Confirm the assistant does not claim to verify payments or access private accounts.
6. Confirm the WhatsApp handoff opens +255717001506.

## Cost and privacy
FAQ answers are processed locally by the website and do not incur AI API usage. Groq usage, if enabled, is subject to Groq's current pricing, free-tier eligibility, rate limits and terms. Review https://console.groq.com/docs/models and https://console.groq.com/docs/api-reference before enabling public traffic.

The implementation connects only to the public approved-book catalogue for book discovery. It does not connect to customer accounts, coupons, seller dashboards, or payment records. It must not be treated as proof of payment or a source of account-specific status.

## Rollout safety
This branch is separate from `main`. Do not merge or promote to Production without explicit owner approval.
