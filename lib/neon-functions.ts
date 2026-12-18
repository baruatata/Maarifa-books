import { randomUUID } from "node:crypto";

/**
 * Sends service notifications through the authenticated Neon Function.
 * The same endpoint handles Better Auth OTPs and internal SMS messages.
 */
export async function sendNeonInternalSms(phoneInput: string, messageInput: string) {
  if (process.env.NEON_INTERNAL_SMS_ENABLED !== "true") {
    return { success: false, error: "SMS za taarifa zimezimwa kwenye Preview kwa sasa." };
  }
  const endpoint = process.env.NEON_BETTER_AUTH_OTP_URL;
  const token = process.env.NEON_BETTER_AUTH_OTP_TOKEN;
  const digits = String(phoneInput ?? "").replace(/\D/g, "");
  const normalized = digits.startsWith("0") && digits.length === 10
    ? "+255" + digits.slice(1)
    : digits.startsWith("255") && digits.length === 12
      ? "+" + digits
      : digits.length === 9 && /^[67]/.test(digits)
        ? "+255" + digits
        : String(phoneInput ?? "");
  const message = String(messageInput ?? "").trim();
  if (!endpoint || !token) return { success: false, error: "Huduma ya SMS haijasanidiwa." };
  if (!/^\+255[67]\d{8}$/.test(normalized) || !message || message.length > 300) {
    return { success: false, error: "Namba au ujumbe wa SMS si sahihi." };
  }
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Maarifa-Better-Auth-OTP": "1",
      },
      body: JSON.stringify({
        type: "notification",
        eventId: randomUUID(),
        phoneNumber: normalized,
        message,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => ({}));
      const error =
        payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "SMS haikutumwa.";
      return { success: false, error };
    }
    return { success: true };
  } catch {
    return { success: false, error: "Huduma ya SMS haipatikani kwa sasa." };
  }
}
