# MaarifaBooks

Fresh rebuild of the MaarifaBooks digital bookstore marketplace for Tanzania.

## Stack
- Next.js 14, React and TypeScript
- Mobile-first storefront inspired by the structure and editorial feel of modern bookstore themes
- PostgreSQL schema for customers, sellers, books, OTP challenges, coupon requests, coupons, notifications and audit events

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Project status
The storefront foundation and initial database schema are committed. Authentication, SMS delivery, seller workflows, secure book storage and the reader are separate implementation stages and are not yet production-ready.

## Security and deployment rules
- Do not connect the legacy Supabase project.
- Do not commit API keys, database credentials, session secrets or OTP values.
- Customer phone OTP and seller/admin email-password authentication must remain separate.
- Admin access must be a separate route and must not be advertised in the public login popup.
- Do not deploy to Preview or Production without the owner's explicit approval.
