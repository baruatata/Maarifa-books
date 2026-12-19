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
- Public book catalog API and seller book metadata API.
- Customer coupon request API, seller coupon issuance API, and secure one-time coupon verification.

## Not yet production-ready
- eHub SMS sending remains intentionally disabled until the owner confirms the official API URL, request format and credentials.
- No new PostgreSQL database has been provisioned or connected; schema must be applied to a new database.
- Private PDF/EPUB storage, sample chapter extraction, secure reader access and coupon-to-reader session handoff are not complete.
- Seller password reset, email verification, customer notifications and admin book moderation UI remain to be completed.
- Sample book cards on the homepage are demonstration content, not live database listings.

## Security and deployment rules
- Do not connect the legacy Supabase project or deleted Neon project.
- Do not commit API keys, database credentials, session secrets or OTP values.
- Customer phone OTP and seller/admin email-password authentication remain separate.
- Admin access is a separate route and is not advertised in the public login popup.
- Never expose full book file URLs publicly.
- Do not deploy to Preview or Production without the owner's explicit approval.
