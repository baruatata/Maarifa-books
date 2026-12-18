-- Ensure Better Auth sessions receive a database-generated ID when the adapter
-- omits the id field during phone-number verification.
-- Scoped to the isolated Neon candidate branch; does not alter live Supabase.
ALTER TABLE better_auth."session"
  ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;
