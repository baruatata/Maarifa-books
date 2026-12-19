# Database setup

MaarifaBooks is being rebuilt against a fresh PostgreSQL database.

## Safety
- Create a brand-new database for this rebuild.
- Do not use the legacy Supabase project or any deleted Neon project.
- Never commit a database URL, password, SMS key, or session secret.
- Keep the database connection string in the hosting provider's encrypted environment variables.

## Apply the schema
1. Create a new PostgreSQL database with TLS enabled.
2. Connect using a trusted SQL client.
3. Review and apply `database/schema.sql`.
4. Configure `DATABASE_URL` in the deployment environment only after the database is ready.

## Current status
The schema is the initial data model, not a finished backend. Authentication, authorization, coupon redemption, private file storage, and SMS delivery must be implemented and tested before real users or production data are connected.

Customer authentication is planned around phone + SMS OTP. Seller and administrator access use email/password. Admin accounts must be provisioned securely by an operator, never through public signup.
