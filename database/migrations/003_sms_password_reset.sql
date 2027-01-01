-- Lookup index for SMS OTP password resets (purpose already exists in otp_challenges).
create index if not exists otp_password_reset_lookup_idx
  on otp_challenges(phone, purpose, created_at desc)
  where purpose = 'password_reset';
