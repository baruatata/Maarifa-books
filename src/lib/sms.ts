export async function sendSms(_phone: string, _message: string): Promise<boolean> {
  // Deliberately disabled until the owner supplies the official eHub API URL,
  // request format, and credentials. Never guess a provider endpoint.
  if (!process.env.EHUB_API_URL || !process.env.EHUB_API_KEY || !process.env.EHUB_SENDER_ID) {
    return false;
  }
  // Provider-specific implementation is added after the eHub API contract is confirmed.
  return false;
}
