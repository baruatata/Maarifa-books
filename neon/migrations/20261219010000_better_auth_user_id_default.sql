-- Fix phone OTP sign-up on the isolated MaarifaBooks Development branch.
-- Better Auth's phone-number plugin can omit the user ID while creating a
-- verified phone account. Generate UUID text IDs in Postgres so the existing
-- profile bridge receives a valid UUID. No rows are deleted or rewritten.
ALTER TABLE better_auth."user"
  ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;

-- Apply the same safe default to Better Auth tables whose adapters may omit IDs.
ALTER TABLE better_auth."account"
  ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;

ALTER TABLE better_auth."verification"
  ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;

ALTER TABLE better_auth."jwks"
  ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;
