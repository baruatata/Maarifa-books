-- MaarifaBooks schema v1 (Neon PostgreSQL). Run on a DIRECT (non-pooled) connection.
-- Safe to apply on a fresh Neon branch. Does NOT touch Supabase or any existing data.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE app_role AS ENUM ('buyer', 'seller', 'admin');
CREATE TYPE review_status AS ENUM ('pending', 'approved', 'rejected', 'suspended');
CREATE TYPE otp_purpose AS ENUM ('buyer_login', 'buyer_signup', 'seller_phone_verify');
CREATE TYPE coupon_request_status AS ENUM ('requested', 'payment_confirmed', 'fulfilled', 'cancelled');
CREATE TYPE book_format AS ENUM ('pdf', 'epub', 'audio');

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email citext UNIQUE, phone text UNIQUE,
  password_hash text, email_verified_at timestamptz, phone_verified_at timestamptz,
  is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contact_present CHECK (email IS NOT NULL OR phone IS NOT NULL),
  CONSTRAINT phone_format CHECK (phone IS NULL OR phone ~ '^255[67][0-9]{8}$')
);
CREATE TRIGGER users_updated BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, full_name text NOT NULL,
  whatsapp text, photo_key text, language text NOT NULL DEFAULT 'sw' CHECK (language IN ('sw','en')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER profiles_updated BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE user_roles (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, role app_role NOT NULL,
  granted_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);
CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE, user_agent text, ip inet, expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE INDEX sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE phone_otp_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), phone text NOT NULL, purpose otp_purpose NOT NULL,
  code_hash text NOT NULL, attempts int NOT NULL DEFAULT 0, max_attempts int NOT NULL DEFAULT 5,
  expires_at timestamptz NOT NULL, consumed_at timestamptz, delivered_at timestamptz,
  pending_full_name text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX otp_lookup_idx ON phone_otp_codes(phone, purpose, created_at DESC);
CREATE TABLE email_verification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE rate_limits (key text NOT NULL, window_start timestamptz NOT NULL, hits int NOT NULL DEFAULT 1, PRIMARY KEY (key, window_start));

CREATE TABLE seller_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_name text, whatsapp text NOT NULL, terms_accepted_at timestamptz NOT NULL,
  status review_status NOT NULL DEFAULT 'pending', reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz, reject_reason text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seller_apps_status_idx ON seller_applications(status);
CREATE TABLE sellers (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  application_id uuid REFERENCES seller_applications(id), display_name text NOT NULL,
  whatsapp text NOT NULL, status review_status NOT NULL DEFAULT 'approved', created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE book_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE,
  name_sw text NOT NULL, name_en text NOT NULL
);
CREATE TABLE books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seller_id uuid NOT NULL REFERENCES sellers(user_id) ON DELETE RESTRICT,
  category_id uuid REFERENCES book_categories(id), title text NOT NULL, author text NOT NULL,
  description text, language text NOT NULL CHECK (language IN ('sw','en')),
  price_tzs integer NOT NULL DEFAULT 0 CHECK (price_tzs >= 0),
  is_free boolean GENERATED ALWAYS AS (price_tzs = 0) STORED, cover_key text,
  status review_status NOT NULL DEFAULT 'pending', reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz, reject_reason text, read_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER books_updated BEFORE UPDATE ON books FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE INDEX books_status_idx ON books(status, created_at DESC);
CREATE INDEX books_seller_idx ON books(seller_id);
CREATE INDEX books_search_idx ON books USING gin (to_tsvector('simple', title || ' ' || author));
CREATE TABLE book_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), book_id uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  format book_format NOT NULL, storage_key text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 36700160),
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (book_id, format)
);
CREATE TABLE book_previews (
  book_id uuid PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE, storage_key text NOT NULL,
  auto_generated boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE book_chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), book_id uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  position int NOT NULL, title text NOT NULL, UNIQUE (book_id, position)
);
CREATE TABLE reading_progress (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE, location text NOT NULL,
  percent numeric(5,2) NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), buyer_id uuid NOT NULL REFERENCES users(id),
  total_tzs integer NOT NULL CHECK (total_tzs >= 0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books(id), price_tzs integer NOT NULL CHECK (price_tzs >= 0),
  UNIQUE (order_id, book_id)
);
CREATE TABLE book_access (
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE, granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (buyer_id, book_id)
);
CREATE TABLE coupon_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), buyer_id uuid NOT NULL REFERENCES users(id),
  book_id uuid NOT NULL REFERENCES books(id), seller_id uuid NOT NULL REFERENCES sellers(user_id),
  status coupon_request_status NOT NULL DEFAULT 'requested', payment_confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX coupon_req_open_uq ON coupon_requests(buyer_id, book_id)
  WHERE status IN ('requested','payment_confirmed');
CREATE INDEX coupon_req_seller_idx ON coupon_requests(seller_id, status);
CREATE TABLE book_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code char(6) NOT NULL UNIQUE CHECK (code ~ '^[0-9]{6}$'),
  request_id uuid NOT NULL UNIQUE REFERENCES coupon_requests(id), buyer_id uuid NOT NULL REFERENCES users(id),
  book_id uuid NOT NULL REFERENCES books(id), seller_id uuid NOT NULL REFERENCES sellers(user_id),
  used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), coupon_id uuid NOT NULL UNIQUE REFERENCES book_coupons(id),
  buyer_id uuid NOT NULL REFERENCES users(id), redeemed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE seller_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), request_id uuid NOT NULL UNIQUE REFERENCES coupon_requests(id),
  seller_id uuid NOT NULL REFERENCES sellers(user_id), amount_tzs integer NOT NULL CHECK (amount_tzs >= 0),
  confirmed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL, title text NOT NULL, body text, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notif_user_idx ON notifications(user_id, read_at);
CREATE TABLE account_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL, title text NOT NULL, body text, sms_status text, read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  subject text NOT NULL, message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
  response text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE marketing_consents (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('sms','email','whatsapp')), consented boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, channel)
);
CREATE TABLE audit_logs (
  id bigserial PRIMARY KEY, actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL, entity text, entity_id text, meta jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_idx ON audit_logs(created_at DESC);
CREATE TABLE system_settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE OR REPLACE FUNCTION audit_immutable() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_no_update BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION audit_immutable();

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE phone_otp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_files ENABLE ROW LEVEL SECURITY;

INSERT INTO book_categories (slug, name_sw, name_en) VALUES
 ('elimu','Elimu','Education'),('biashara','Biashara','Business'),('dini','Dini','Religion'),
 ('riwaya','Riwaya','Fiction'),('afya','Afya','Health'),('teknolojia','Teknolojia','Technology')
ON CONFLICT DO NOTHING;
COMMIT;
