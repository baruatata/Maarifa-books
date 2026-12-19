# MaarifaBooks

Fresh rebuild of the MaarifaBooks digital bookstore marketplace for Tanzania.

## Stack
- Next.js 14, React and TypeScript
- Mobile-first Swahili storefront
- PostgreSQL schema for customers, sellers, books, OTP challenges, coupon requests, coupons, notifications and audit events
- Signed HTTP-only sessions and bcrypt password hashing

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Implemented foundation
- Responsive public storefront and account dialog.
- Customer phone OTP request/verification API.
- Seller email/password registration and login APIs.
- Separate administrator login at `/admin/ingia`.
- Protected administrator seller review panel at `/admin`.
- Protected seller dashboard at `/dashboard` with book metadata creation and seller-owned book listing.
- Admin seller approval/rejection/suspension APIs and audit events.
- Seller book submission for review and administrator book approval/rejection panel with notifications and audit events.
- Public book catalog API and seller book metadata API.
- Customer coupon request API, seller coupon issuance API, and secure one-time coupon verification.

## Not yet production-ready
- eHub SMS sending remains intentionally disabled until the owner confirms the official API URL, request format and credentials.
- No new PostgreSQL database has been provisioned or connected; schema must be applied to a new database.
- Private PDF/EPUB storage, seller uploads, one-time coupon redemption, short-lived reader grants, protected file delivery and a full-width PDF/EPUB reader are implemented in code; live use still requires a configured PostgreSQL database and private R2 bucket.
- Seller password reset, email verification, customer notifications and admin book moderation UI remain to be completed.
- Sample book cards on the homepage are demonstration content, not live database listings.


## Private book file storage
- Seller upload uses short-lived signed PUT URLs to a private Cloudflare R2 bucket.
- The API checks seller ownership, file type and size (35 MiB for PDF/EPUB; 5 MiB for cover images), then verifies the stored object before recording its private key.
- Required environment variables: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME`.
- Apply `database/migrations/002_private_book_storage.sql` to an existing fresh database, or use the updated `database/schema.sql` when creating it.
- Configure the R2 bucket as private. Set bucket CORS to allow `PUT`, `GET` and `HEAD` from the app origin and allow the `Content-Type` request header; expose no public bucket URL.
- Uploads and reading are not usable until R2 credentials, bucket CORS and the database are configured. Apply the schema before enabling the app.

## Security and deployment rules
- Do not connect the legacy Supabase project or deleted Neon project.
- Do not commit API keys, database credentials, session secrets or OTP values.
- Customer phone OTP and seller/admin email-password authentication remain separate.
- Admin access is a separate route and is not advertised in the public login popup.
- Never expose full book file URLs publicly.
- Do not deploy to Preview or Production without the owner's explicit approval.
