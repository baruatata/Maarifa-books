# MaarifaBooks v2 — rebuild workspace

Hili ni eneo la v2 lililotokana na faili lililotolewa na mmiliki wa mradi `maarifabooks-v2.zip`.

## Muundo uliopo kwenye chanzo
- `shared/`: PostgreSQL connection, crypto, phone normalization, HTTP helpers, rate limiting na email.
- `features/auth/`: buyer OTP service, session, eHub SMS adapter.
- `features/coupons/`: coupon rules, service na PostgreSQL adapter.
- `app/api/`: buyer OTP, seller/admin auth, seller/book moderation na coupon endpoints.
- `db/migrations/0001_schema.sql`: schema ya Neon.
- `tests/`: core na flow tests.

## Uthibitishaji wa chanzo
- 17/17 unit/flow tests zimepita kwa Node test runner.
- Hakuna majaribio ya live Neon, eHub SMS au Resend yaliyothibitishwa.
- eHub signature/fields zimewekewa TODO kwenye chanzo; lazima zilinganishwe na integration inayofanya kazi kabla ya kuwasha OTP production.

## Usalama wa data
Migration hii ni ya database mpya/branch mpya ya Neon pekee. Usii-run dhidi ya Supabase au database ya Production iliyopo. Kwanza tengeneza branch tupu ya Neon na hakiki connection string ya direct connection.
