import { createHmac } from "node:crypto";

const recentRequests = new Map();
const completedEvents = new Set();

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i++) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function sendSms(phone, message) {
  const apiId = process.env.EHUB_API_ID;
  const secret = process.env.EHUB_SECRET_KEY;
  const senderId = process.env.EHUB_OTP_SENDER_UUID;
  if (!apiId || !secret || !senderId) throw new Error("eHub haijakamilika.");
  const path = "/api/v1/sms/send";
  const body = JSON.stringify({ to: phone, message, sender_id: senderId });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", secret).update([timestamp, "POST", path, body].join("\n")).digest("hex");
  const response = await fetch("https://sms.ehub.co.tz" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiId,
      "X-Timestamp": timestamp,
      "X-Signature": signature,
      "Content-Type": "application/json",
      "User-Agent": "MaarifaBooks/1.0",
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success !== true) throw new Error("eHub imeshindwa kutuma SMS.");
}

async function handleBetterAuthOtp(req) {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const expected = process.env.NEON_BETTER_AUTH_OTP_TOKEN ?? "";
  const provided = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!expected || !provided || !constantTimeEqual(provided, expected)) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (process.env.NEON_BETTER_AUTH_SMS_ENABLED !== "true") {
    return json({ error: "SMS delivery is disabled for this migration Preview." }, 503);
  }
  try {
    const input = await req.json();
    const eventId = String(input.eventId ?? "");
    const phone = String(input.phoneNumber ?? "");
    const type = String(input.type ?? "otp");
    const code = String(input.code ?? "");
    const message = String(input.message ?? "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(eventId) || !/^\+[1-9]\d{7,14}$/.test(phone)) {
      return json({ error: "Invalid OTP delivery payload" }, 400);
    }
    if (type === "notification" ? (!message || message.length > 300) : !/^\d{6}$/.test(code)) {
      return json({ error: "Invalid SMS message" }, 400);
    }
    if (completedEvents.has(eventId)) return new Response(null, { status: 204 });
    const now = Date.now();
    const previous = recentRequests.get(phone) ?? [];
    const recent = previous.filter((timestamp) => now - timestamp < 60_000);
    const limit = type === "notification" ? 5 : 2;
    if (recent.length >= limit) return json({ error: "Subiri kidogo kabla ya kutuma SMS nyingine." }, 429);
    recent.push(now);
    recentRequests.set(phone, recent);
    const sms = type === "notification"
      ? message
      : "Msimbo wako wa kuingia MaarifaBooks ni " + code + ". Utatumika ndani ya dakika 5. Usimpe mtu yeyote.";
    await sendSms(phone.slice(1), sms);
    completedEvents.add(eventId);
    if (completedEvents.size > 5000) completedEvents.clear();
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Better Auth OTP delivery failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Imeshindikana kutuma OTP kwa sasa." }, 503);
  }
}

export default {
  async fetch(req) {
    if (req.headers.get("x-maarifa-better-auth-otp") === "1") return handleBetterAuthOtp(req);
    return json({ error: "Not found" }, 404);
  },
};
