-- Add missing rate-limit tables to the fresh MaarifaBooks Neon database.
-- Safe to apply repeatedly; existing tables and rows are preserved.
create table if not exists password_login_attempts (
  id bigserial primary key,
  role account_role not null check (role in ('seller','admin')),
  email text not null,
  created_at timestamptz not null default now()
);
create index if not exists password_login_attempts_lookup_idx
  on password_login_attempts(role, email, created_at desc);

create table if not exists coupon_verification_attempts (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  customer_phone text not null,
  created_at timestamptz not null default now()
);
create index if not exists coupon_verify_attempts_lookup_idx
  on coupon_verification_attempts(book_id, customer_phone, created_at desc);
