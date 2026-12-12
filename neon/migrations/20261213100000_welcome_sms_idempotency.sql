-- One-time welcome SMS delivery ledger. A unique user_id prevents duplicate sends
-- when an auth confirmation callback is retried or the user opens the link again.
CREATE TABLE IF NOT EXISTS public.welcome_sms_deliveries (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone_number text NOT NULL CHECK (phone_number ~ '^255[67][0-9]{8}$'),
  status text NOT NULL CHECK (status IN ('pending', 'sent')),
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  CONSTRAINT welcome_sms_sent_has_timestamp CHECK (status <> 'sent' OR sent_at IS NOT NULL)
);

REVOKE ALL ON TABLE public.welcome_sms_deliveries FROM PUBLIC, anon, authenticated;
