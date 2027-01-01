# Admin account recovery

1. Open `/admin/forgot-password` and request a secure recovery link using the configured Admin email.
2. The email link opens `/admin/reset-password?token=...`.
3. Enter a Tanzanian mobile number and verify the SMS OTP.
4. Set a new password. The verified phone number is saved on the Admin account for future SMS recovery.

The reset token expires after 30 minutes and is single-use. OTP codes expire after five minutes and are attempt-limited.
