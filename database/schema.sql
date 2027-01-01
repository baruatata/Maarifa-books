-- MaarifaBooks fresh PostgreSQL schema.
-- Apply to a NEW database only. Do not point this at the legacy Supabase project.
create extension if not exists pgcrypto;

create type account_role as enum ('customer','seller','admin');
create type seller_status as enum ('pending','approved','rejected','suspended');
create type book_status as enum ('draft','pending_review','published','rejected','archived');
create type book_access as enum ('free','paid');
create type coupon_request_status as enum ('pending','confirmed','cancelled');
create type coupon_status as enum ('active','redeemed','expired','revoked');

create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  role account_role not null,
  full_name text not null,
  email text unique,
  phone text unique,
  password_hash text,
  avatar_url text,
  seller_status seller_status,
  email_verified_at timestamptz,
  phone_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint account_login_method check (
    (role = 'customer' and phone is not null) or
    (role in ('seller','admin') and email is not null)
  )
);

-- Failed password attempts are counted per role and normalized email.
create table if not exists password_login_attempts (
  id bigserial primary key,
  role account_role not null check (role in ('seller','admin')),
  email text not null,
  created_at timestamptz not null default now()
);
create index if not exists password_login_attempts_lookup_idx
  on password_login_attempts(role, email, created_at desc);

create table if not exists otp_challenges (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  purpose text not null check (purpose in ('customer_login','phone_verification','password_reset')),
  code_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists otp_phone_created_idx on otp_challenges(phone, created_at desc);

create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references accounts(id) on delete cascade,
  title text not null,
  author_name text not null,
  description text not null default '',
  category text not null,
  language text not null default 'sw',
  access_type book_access not null default 'paid',
  price_tzs integer not null default 0 check (price_tzs >= 0),
  cover_image_url text,
  sample_file_url text,
  full_file_url text,
  full_file_key text,
  sample_file_key text,
  cover_image_key text,
  file_format text check (file_format in ('pdf','epub')),
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes <= 36700160),
  status book_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists books_public_listing_idx on books(status, category, published_at desc);

create table if not exists coupon_requests (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  payment_reference text,
  status coupon_request_status not null default 'pending',
  seller_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists book_coupons (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references coupon_requests(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  customer_phone text not null,
  code_hash text not null unique,
  status coupon_status not null default 'active',
  expires_at timestamptz,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists active_coupon_lookup_idx on book_coupons(book_id, customer_phone, status);

-- Coupon verification throttling: limits six-digit code guessing per book and phone.
create table if not exists coupon_verification_attempts (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  customer_phone text not null,
  created_at timestamptz not null default now()
);
create index if not exists coupon_verify_attempts_lookup_idx
  on coupon_verification_attempts(book_id, customer_phone, created_at desc);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references accounts(id) on delete cascade,
  event_type text not null,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists audit_events (
  id bigserial primary key,
  actor_id uuid references accounts(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Security note: API must enforce role checks, OTP rate limits, hashed OTPs/coupons,
-- private book storage and signed reader access. Never expose full_file_url publicly.
