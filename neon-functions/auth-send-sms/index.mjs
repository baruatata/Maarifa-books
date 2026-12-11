import { Pool } from "pg";
import { Webhook } from "standardwebhooks";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
const cors = {
  "Access-Control-Allow-Origin": process.env.APP_ORIGIN ?? "https://maarifabooks.vercel.app",
  "Access-Control-Allow-Headers": "content-type, webhook-id, webhook-timestamp, webhook-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function phoneValues(value) {
  const digits = String(value ?? "").replace(/[^0-9]/g, "");
  let national = "";
  if (digits.startsWith("0") && digits.length === 10) national = digits.slice(1);
  else if (digits.startsWith("255") && digits.length === 12) national = digits.slice(3);
  else if ((digits.startsWith("7") || digits.startsWith("6")) && digits.length === 9) national = digits;
  else throw new Error("Namba ya simu si sahihi.");
  return ["+255" + national, "255" + national, "0" + national, national];
}
async function sendEhubSms(to, message) {
  const apiId = process.env.EHUB_API_ID, secret = process.env.EHUB_SECRET_KEY, senderUuid = process.env.EHUB_OTP_SENDER_UUID;
  if (!apiId || !secret || !senderUuid) throw new Error("Mipangilio ya eHUB haijakamilika.");
  const path = "/api/v1/sms/send", body = JSON.stringify({ to, message, sender_id: senderUuid });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await hmacHex(secret, [timestamp, "POST", path, body].join("\n"));
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch("https://sms.ehub.co.tz" + path, {
      method: "POST",
      headers: { Authorization: "Bearer " + apiId, "X-Timestamp": timestamp, "X-Signature": signature, "Content-Type": "application/json", "User-Agent": "MaarifaBooks/1.0" },
      body, signal: controller.signal
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success !== true || !result?.data?.message_id) throw new Error("eHUB SMS haijakubali ombi (HTTP " + response.status + ").");
  } catch (error) {
    if (controller.signal.aborted) throw new Error("eHUB haijajibu ndani ya muda wa OTP hook.");
    throw error;
  } finally { clearTimeout(timeout); }
}
export default {
  async fetch(req) {
    if (req.method === "OPTIONS") return new Response("{}", { headers: cors });
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    try {
      const rawBody = await req.text();
      const configuredSecret = process.env.SEND_SMS_HOOK_SECRET;
      if (!configuredSecret) throw new Error("SEND_SMS_HOOK_SECRET haijawekwa.");
      const hookSecret = configuredSecret.replace(/^v1,whsec_/, "");
      const event = new Webhook(hookSecret).verify(rawBody, Object.fromEntries(req.headers.entries()));
      const rawPhone = String(event?.user?.phone ?? ""), values = phoneValues(rawPhone);
      const to = values[1], otp = String(event?.sms?.otp ?? ""), userId = String(event?.user?.id ?? "");
      if (!/^\d{6}$/.test(otp) || !/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("OTP payload si sahihi.");
      const matches = await pool.query("SELECT id FROM public.profiles WHERE phone = ANY($1::text[])", [values]);
      if (matches.rows.some((profile) => profile.id !== userId)) {
        throw new Error("Namba hii inahusishwa na akaunti ya awali. Ingia kwa njia ya awali ili kuunganisha akaunti bila kupoteza historia yako.");
      }
      await sendEhubSms(to, "Namba yako ya uthibitisho MaarifaBooks ni " + otp + ". Itatumika ndani ya dakika 5. Usimpe mtu yeyote.");
      return json({});
    } catch (error) {
      console.error("auth-send-sms error:", error instanceof Error ? error.message : "unknown");
      return json({ error: "SMS hook failed" }, 500);
    }
  }
};
