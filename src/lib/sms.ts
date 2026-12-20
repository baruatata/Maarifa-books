import { createHmac } from "node:crypto";

const DEFAULT_EHUB_BASE_URL = "https://sms.ehub.co.tz";
const SEND_PATH = "/api/v1/sms/send";

function normalizeTanzanianPhone(phone: string): string | null {
  const digits = phone.replace(/[\\s()+-]/g, "");
  if (/^0[67][0-9]{8}$/.test(digits)) return `255${digits.slice(1)}`;
  if (/^255[67][0-9]{8}$/.test(digits)) return digits;
  if (/^\\+255[67][0-9]{8}$/.test(phone.replace(/[\\s()-]/g, ""))) {
    return phone.replace(/[\\s()-]/g, "").slice(1);
  }
  return null;
}

export async function sendSms(phone: string, message: string): Promise<boolean> {
  const apiKey = process.env.EHUB_API_KEY;
  const apiSecret = process.env.EHUB_API_SECRET;
  const senderId = process.env.EHUB_SENDER_ID;

  if (!apiKey || !apiSecret || !senderId || !message.trim()) return false;

  const to = normalizeTanzanianPhone(phone);
  if (!to) return false;

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const body = JSON.stringify({ to, message, sender_id: senderId });
  const payload = [timestamp, "POST", SEND_PATH, body].join("\\n");
  const signature = createHmac("sha256", apiSecret).update(payload).digest("hex");
  const baseUrl = (process.env.EHUB_API_URL || DEFAULT_EHUB_BASE_URL).replace(/\\/+$/, "");

  try {
    const response = await fetch(`${baseUrl}${SEND_PATH}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-Timestamp": timestamp,
        "X-Signature": signature,
        "Content-Type": "application/json"
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(12_000)
    });

    const result = (await response.json()) as {
      success?: boolean;
      data?: { status?: string };
    };

    return response.ok && result.success === true;
  } catch {
    return false;
  }
}
