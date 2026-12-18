import { createHmac } from "node:crypto";

const response = (status) => new Response(null, {
  status,
  headers: { "Cache-Control": "no-store" },
});

function normalizePhone(value) {
  const digits = String(value ?? "").replace(/\\D/g, "");
  const normalized = digits.startsWith("0") && digits.length === 10
    ? "+255" + digits.slice(1)
    : digits.startsWith("255") && digits.length === 12
      ? "+" + digits
      : digits.length === 9 && /^[67]/.test(digits)
        ? "+255" + digits
        : String(value ?? "");
  return /^\\+255[67]\\d{8}$/.test(normalized) ? normalized : "";
}

async function sendSms(phone, message) {
  const path = "/api/v1/sms/send";
  const body = JSON.stringify({
    to: phone.slice(1),
    message,
    sender_id: process.env.EHUB_OTP_SENDER_UUID,
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", process.env.EHUB_SECRET_KEY)
    .update([timestamp, "POST", path, body].join("\\n"))
    .digest("hex");
  const result = await fetch("https://sms.ehub.co.tz" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.EHUB_API_ID,
      "X-Timestamp": timestamp,
      "X-Signature": signature,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body,
    signal: AbortSignal.timeout(8000),
  });
  const payload = await result.json().catch(() => null);
  return result.ok && payload?.success === true && Boolean(payload?.data?.message_id);
}

export default {
  async fetch(request) {
    if (request.method !== "POST" || request.headers.get("x-maarifa-better-auth-otp") !== "1") {
      return response(404);
    }
    if ((request.headers.get("authorization") || "") !== "Bearer " + (process.env.NEON_BETTER_AUTH_OTP_TOKEN || "")) {
      return response(401);
    }
    if (process.env.NEON_BETTER_AUTH_SMS_ENABLED !== "true") return response(503);

    try {
      const input = await request.json();
      const phone = normalizePhone(input.phoneNumber);
      if (!phone) return response(400);

      let message = "";
      if (input.type === "notification") {
        message = String(input.message ?? "").trim();
        if (!message || message.length > 300 || /[\\r\\n]/.test(message)) return response(400);
      } else {
        const code = String(input.code ?? "");
        if (!/^\\d{6}$/.test(code)) return response(400);
        message = "Msimbo wako wa MaarifaBooks ni " + code + ". Unaisha ndani ya dakika 5.";
      }

      return await sendSms(phone, message) ? response(204) : response(503);
    } catch {
      return response(503);
    }
  },
};
