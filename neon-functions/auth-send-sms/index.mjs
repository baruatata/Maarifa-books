import { Pool } from "pg";
import { Webhook } from "standardwebhooks";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

const cors = {
  "Access-Control-Allow-Origin": "https://maarifabooks.vercel.app",
  "Access-Control-Allow-Headers": "content-type, webhook-id, webhook-timestamp, webhook-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

async function hmacHex(secret: string, payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function phoneValues(value: string) {
  const digits = value.replace(/[^0-9]/g, "");
  let national = "";
  if (digits.startsWith("0") && digits.length === 10) national = digits.slice(1);
  else if (digits.startsWith("255") && digits.length === 12) national = digits.slice(3);
  else if ((digits.startsWith("7") || digits.startsWith("6")) && digits.length === 9) national = digits;
  else throw new Error("Namba ya simu si sahihi.");
  return ["+255" + national, "255" + national, "0" + national, national];
}

async function sendEhubSms(phone: string, message: string) {
  const apiId = process.env."EHUB_API_ID");
  const secret = process.env."EHUB_SECRET_KEY");
  const senderUuid = process.env."EHUB_OTP_SENDER_UUID");
  if (!apiId || !secret || !senderUuid) throw new Error("Mipangilio ya eHUB haijakamilika.");

  const path = "/api/v1/sms/send";
  const body = JSON.stringify({ to: phone, message, sender_id: senderUuid });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await hmacHex(secret, [timestamp, "POST", path, body].join("\n"));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  const started = Date.now();

  try {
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
      signal: controller.signal,
    });
    const raw = await response.text();
    let result: Record<string, unknown> = {};
    try { result = JSON.parse(raw); } catch { /* response may not be JSON */ }

    const safeMessage = typeof result.message === "string"
      ? result.message.replace(/[+]?255\\d{9}|0\\d{9}/g, "[PHONE]").slice(0, 240)
      : "No provider message";
    const data = (result.data && typeof result.data === "object") ? result.data as Record<string, unknown> : {};
    const messageId = typeof data.message_id === "string" ? data.message_id : null;
    const deliveryStatus = typeof data.status === "string" ? data.status : null;
    const cost = typeof data.cost === "string" || typeof data.cost === "number" ? data.cost : null;
    const parts = typeof data.parts === "number" ? data.parts : null;
    console.log("eHUB SMS result", JSON.stringify({
      http_status: response.status,
      success: result.success === true,
      provider_code: typeof result.code === "string" || typeof result.code === "number" ? result.code : null,
      provider_message: safeMessage,
      message_id: messageId,
      initial_status: deliveryStatus,
      cost,
      parts,
      rate_limit_remaining: response.headers.get("X-RateLimit-Remaining"),
      elapsed_ms: Date.now() - started,
    }));

    if (!response.ok || result.success !== true || !messageId) {
      throw new Error("eHUB SMS request rejected or missing message ID (HTTP " + response.status + "). " + safeMessage);
    }
  } catch (error) {
    if (controller.signal.aborted) {
      console.error("eHUB SMS timeout", JSON.stringify({ timeout_ms: 3500, elapsed_ms: Date.now() - started }));
      throw new Error("eHUB haijajibu ndani ya muda wa OTP hook.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export default { async fetch(req: Request) {
  if (req.method === "OPTIONS") return new Response(JSON.stringify({}), { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });

  try {
    const rawBody = await req.text();
    const configuredSecret = process.env."SEND_SMS_HOOK_SECRET");
    if (!configuredSecret) throw new Error("SEND_SMS_HOOK_SECRET haijawekwa.");
    const hookSecret = configuredSecret.replace(/^v1,whsec_/, "");
    const event = new Webhook(hookSecret).verify(rawBody, Object.fromEntries(req.headers.entries())) as {
      user?: { id?: string; phone?: string | null };
      sms?: { otp?: string | null };
    };

    const rawPhone = String(event.user?.phone ?? "");
    const phone = phoneValues(rawPhone)[1]; // eHUB expects Tanzania MSISDN without the leading plus, matching seller OTP.
    const otp = String(event.sms?.otp ?? "");
    const userId = String(event.user?.id ?? "");
    if (!/^\d{6}$/.test(otp) || !userId) throw new Error("OTP payload si sahihi.");

    const supabaseUrl = process.env."SUPABASE_URL");
    const serviceKey = process.env."SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) throw new Error("Mipangilio ya Supabase haijakamilika.");
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: matches, error: lookupError } = await admin.from("profiles").select("id").in("phone", phoneValues(rawPhone));
    if (lookupError) throw new Error("Imeshindikana kuhakiki akaunti ya namba hii.");
    if ((matches ?? []).some((profile) => profile.id !== userId)) {
      throw new Error("Namba hii inahusishwa na akaunti ya awali. Ingia kwa njia ya awali ili kuunganisha akaunti bila kupoteza historia yako.");
    }

    await sendEhubSms(phone, "Namba yako ya uthibitisho MaarifaBooks ni " + otp + ". Itatumika ndani ya dakika 5. Usimpe mtu yeyote.");
    return new Response(JSON.stringify({}), { status: 200, headers: cors });
  } catch (error) {
    console.error("auth-send-sms error:", error instanceof Error ? error.message : "unknown");
    return new Response(JSON.stringify({ error: "SMS hook failed" }), { status: 500, headers: cors });
  }
}};
