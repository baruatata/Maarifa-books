# MaarifaBooks

Fresh rebuild of the MaarifaBooks digital bookstore marketplace for Tanzania.

## Stack
- Next.js 15, React and TypeScript
- Mobile-first Swahili storefront with Ubuntu typography
- PostgreSQL (Neon) for accounts, books, OTP challenges, coupon requests, coupons, notifications and audit events
- Signed HTTP-only sessions and bcrypt password hashing
- Private S3-compatible object storage (Neon Storage in Preview)

## Implemented foundation
- Responsive storefront and account dialog.
- Customer phone OTP request/verification API with rate limiting.
- Seller email/password registration and login APIs.
- Separate administrator login at `/admin/ingia`.
- Protected administrator seller review panel at `/admin`.
- Protected seller dashboard at `/dashboard` with book metadata creation and seller-owned book listing.
- Admin seller approval/rejection/suspension APIs and audit events.
- Seller book submission for review and administrator book approval/rejection panel.
- Public book catalog API and seller book metadata API.
- Customer coupon request, seller coupon issuance and secure one-time coupon verification.
- Private PDF/EPUB uploads, cover storage, signed reader access and protected file delivery in code.
- eHUB SMS single-send integration using Bearer API key and HMAC-SHA256 request signing.

## Preview infrastructure
- Neon PostgreSQL is connected through the Vercel Preview-only `DATABASE_URL`.
- Neon Storage has a private bucket named `maarifabooks-private-files` and a scoped read/write credential for this Preview branch.
- S3-compatible storage configuration is supplied via `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_BUCKET_NAME`.
- The health endpoint `/api/health` checks live database connectivity and reports whether SMS and storage configuration values are present. Presence is not proof that an external provider is operational.

## eHUB SMS setup
Set these as sensitive Vercel Preview environment variables for the Preview branch:
- `EHUB_API_URL=https://sms.ehub.co.tz`
- `EHUB_API_KEY` — API key generated in eHUB Dashboard → Developer → API Keys.
- `EHUB_API_SECRET` — matching API secret shown once when the key is created.
- `EHUB_SENDER_ID` — UUID of the approved Youflix Sender ID.

The integration sends JSON to `POST /api/v1/sms/send`, normalizes Tanzanian mobile numbers to `255...`, and signs the exact timestamp, HTTP method, path and raw JSON body using HMAC-SHA256. Never commit or paste API credentials into source control or public chat. After saving the four Preview variables, redeploy Preview and test with a real phone number only after confirming the eHUB wallet has sufficient SMS credits.

## Remaining external setup
- The eHUB API key and secret must be generated and saved privately in Vercel Preview before customer OTP SMS can work.
- First administrator must be created securely using `npm run db:seed-admin` after the owner supplies the admin email/password in a private environment.
- Configure storage CORS for the exact Preview origin if the Neon Storage S3 endpoint requires browser-origin PUT/GET/HEAD; never make the bucket public.

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Fresh database and first administrator
1. Use the new MaarifaBooks Neon project; do not reconnect the legacy Supabase project.
2. Apply `database/schema.sql` to a fresh database. The two rate-limit tables are also present in `database/migrations/20261220_security_rate_limits.sql`.
3. Set `DATABASE_URL` and long random `SESSION_SECRET` / `OTP_SECRET` values in a private environment.
4. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 16 characters), and optionally `ADMIN_FULL_NAME`.
5. Run `npm run db:seed-admin` once. It refuses to overwrite an existing administrator.
6. Remove the bootstrap password from the environment afterwards.

## Security and deployment
- Keep all database and storage credentials in Vercel's sensitive environment variables.
- Customer phone OTP and seller/admin email-password authentication remain separate.
- Admin access is a separate route and is not advertised in the public login popup.
- Never expose private book file URLs or make the book bucket public.
- Do not deploy to Production without the owner's explicit approval.
