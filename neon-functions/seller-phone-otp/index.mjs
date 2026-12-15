import { Pool } from "pg";
import { createPublicKey, verify as verifySignature } from "node:crypto";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
const allowedOrigins = new Set([
  process.env.APP_ORIGIN ?? "https://maarifabooks.vercel.app",
  "https://maarifabooks-git-migration-neon-50a570-baruatata-7134s-projects.vercel.app",
  "https://maarifabooks-htl22de23-baruatata-7134s-projects.vercel.app"
]);
function corsHeaders(req) {
  const origin = req.headers.get("origin") ?? "";
  return {
    ...(allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };
}

async function verifyNeonAuthWebhook(req, rawBody) {
  const signature = req.headers.get("neon-better-auth-signature");
  const kid = req.headers.get("neon-better-auth-signature-kid");
  const timestamp = req.headers.get("neon-better-auth-timestamp");
  if (!signature || !kid || !timestamp) throw new Error("Missing signed webhook headers");
  const timestampMs = Number(timestamp);
  if (!Number.isFinite(timestampMs) || Math.abs(Date.now() - timestampMs) > 5 * 60_000) {
    throw new Error("Webhook timestamp is stale");
  }
  const authBaseUrl = process.env.NEON_AUTH_BASE_URL;
  if (!authBaseUrl) throw new Error("Neon Auth base URL is unavailable");
  const jwksResponse = await fetch(authBaseUrl.replace(/\/$/, "") + "/.well-known/jwks.json", {
    signal: AbortSignal.timeout(5000)
  });
  if (!jwksResponse.ok) throw new Error("Unable to load Neon Auth signing keys");
  const jwks = await jwksResponse.json();
  const jwk = jwks.keys?.find((key) => key.kid === kid);
  if (!jwk) throw new Error("Unknown Neon Auth signing key");
  const [headerB64, emptyPayload, signatureB64] = signature.split(".");
  if (!headerB64 || emptyPayload !== "" || !signatureB64) throw new Error("Invalid detached JWS");
  const payloadB64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const signaturePayloadB64 = Buffer.from(timestamp + "." + payloadB64, "utf8").toString("base64url");
  const signingInput = headerB64 + "." + signaturePayloadB64;
  const publicKey = createPublicKey({ key: jwk, format: "jwk" });
  if (!verifySignature(null, Buffer.from(signingInput), publicKey, Buffer.from(signatureB64, "base64url"))) {
    throw new Error("Invalid Neon Auth webhook signature");
  }
  const event = JSON.parse(rawBody);
  if (event.event_id !== req.headers.get("neon-better-auth-event-id") ||
      event.event_type !== req.headers.get("neon-better-auth-event-type")) {
    throw new Error("Webhook event headers do not match payload");
  }
  return event;
}

async function handleNeonAuthWebhook(req) {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const rawBody = await req.text();
    const event = await verifyNeonAuthWebhook(req, rawBody);
    if (event.event_type !== "send.otp" || event.event_data?.delivery_preference !== "sms") {
      return new Response(null, { status: 204 });
    }
    if (process.env.NEON_AUTH_SMS_ENABLED !== "true") return new Response("SMS delivery is disabled", { status: 503 });
    const eventId = String(event.event_id ?? "");
    const phone = String(event.user?.phone_number ?? "");
    const code = String(event.event_data?.otp_code ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(eventId) || !/^\+[1-9]\d{7,14}$/.test(phone) || !/^\d{6}$/.test(code)) {
      return new Response("Invalid OTP event payload", { status: 400 });
    }
    const reservation = await pool.query(
      "INSERT INTO public.neon_auth_webhook_deliveries (event_id,event_type) VALUES ($1,$2) ON CONFLICT (event_id) DO NOTHING RETURNING event_id",
      [eventId, event.event_type]
    );
    if (!reservation.rowCount) return new Response(null, { status: 204 });
    try {
      await sendSms(phone.replace(/^\+/, ""), "Msimbo wako wa kuingia MaarifaBooks ni " + code +
        ". Utatumika ndani ya dakika 5. Usimpe mtu yeyote.");
    } catch (error) {
      await pool.query("DELETE FROM public.neon_auth_webhook_deliveries WHERE event_id=$1", [eventId]);
      throw error;
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "Webhook delivery failed", { status: 401 });
  }
}

const json = (req, body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders(req) });

function normalizePhone(value) {
  const digits = String(value ?? "").replace(/[^0-9]/g, "");
  if (digits.startsWith("0") && digits.length === 10) return "255" + digits.slice(1);
  if (digits.startsWith("255") && digits.length === 12) return digits;
  if ((digits.startsWith("7") || digits.startsWith("6")) && digits.length === 9) return "255" + digits;
  throw new Error("Namba ya simu iliyosajiliwa si sahihi. Wasiliana na msaada wa MaarifaBooks.");
}
async function hashOtp(userId, phone, code, salt) {
  const input = new TextEncoder().encode(userId + ":" + phone + ":" + code + ":" + salt);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function sendSms(phone, message) {
  const apiId = process.env.EHUB_API_ID;
  const secret = process.env.EHUB_SECRET_KEY;
  const senderId = process.env.EHUB_OTP_SENDER_UUID;
  if (!apiId || !secret || !senderId) throw new Error("eHub haijakamilika. Wasiliana na msimamizi.");
  const path = "/api/v1/sms/send";
  const body = JSON.stringify({ to: phone, message, sender_id: senderId });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signatureBytes = await crypto.subtle.sign("HMAC", key,
    new TextEncoder().encode([timestamp, "POST", path, body].join("\n")));
  const signature = [...new Uint8Array(signatureBytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const response = await fetch("https://sms.ehub.co.tz" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiId, "X-Timestamp": timestamp,
      "X-Signature": signature, "Content-Type": "application/json",
      "User-Agent": "MaarifaBooks/1.0"
    },
    body, signal: AbortSignal.timeout(8000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.success !== true) {
    throw new Error(typeof data?.message === "string" ? data.message : "eHub imeshindwa kutuma SMS.");
  }
}


async function handleBetterAuthOtp(req) {
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  try {
    const expected = process.env.NEON_BETTER_AUTH_OTP_TOKEN;
    const provided = (req.headers.get("authorization") ?? "").replace(/^Bearer\\s+/i, "");
    if (!expected || !provided || !constantTimeEqual(provided, expected)) {
      return json(req, { error: "Unauthorized" }, 401);
    }
    if (process.env.NEON_BETTER_AUTH_SMS_ENABLED !== "true") {
      return json(req, { error: "SMS delivery is disabled for this migration Preview." }, 503);
    }
    const input = await req.json();
    const eventId = String(input.eventId ?? "");
    const phone = String(input.phoneNumber ?? "");
    const code = String(input.code ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(eventId) || !/^\\+[1-9]\\d{7,14}$/.test(phone) || !/^\\d{6}$/.test(code)) {
      return json(req, { error: "Invalid OTP delivery payload" }, 400);
    }

    const recent = await pool.query(
      "select count(*)::int as count from better_auth.otp_delivery where phone_number=$1 and status='sent' and created_at > now() - interval '60 seconds'",
      [phone]
    );
    if ((recent.rows[0]?.count ?? 0) >= 2) {
      return json(req, { error: "Subiri dakika moja kabla ya kuomba OTP nyingine." }, 429);
    }

    const reservation = await pool.query(
      "insert into better_auth.otp_delivery (event_id, phone_number, status) values ($1,$2,'pending') on conflict (event_id) do nothing returning event_id",
      [eventId, phone]
    );
    if (!reservation.rowCount) return new Response(null, { status: 204, headers: corsHeaders(req) });

    try {
      await sendSms(phone.replace(/^\\+/, ""), "Msimbo wako wa kuingia MaarifaBooks ni " + code +
        ". Utatumika ndani ya dakika 5. Usimpe mtu yeyote.");
      await pool.query(
        "update better_auth.otp_delivery set status='sent', sent_at=now() where event_id=$1",
        [eventId]
      );
    } catch (error) {
      await pool.query("delete from better_auth.otp_delivery where event_id=$1", [eventId]);
      console.error("Better Auth OTP delivery failed:", error instanceof Error ? error.message : "unknown");
      return json(req, { error: "Imeshindikana kutuma OTP kwa sasa." }, 503);
    }
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  } catch (error) {
    console.error("Better Auth OTP request rejected:", error instanceof Error ? error.message : "unknown");
    return json(req, { error: "Ombi la OTP halijakubaliwa." }, 400);
  }
}

export default {
  async fetch(req) {
    if (req.headers.get("x-maarifa-better-auth-otp") === "1") return handleBetterAuthOtp(req);
    if (req.headers.has("neon-better-auth-signature")) return handleNeonAuthWebhook(req);
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
    if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
    try {
      const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!token) return json(req, { error: "Tafadhali ingia kwenye akaunti yako tena." }, 401);
      const supabaseUrl = process.env.SUPABASE_URL;
      const anonKey = process.env.SUPABASE_ANON_KEY;
      const salt = process.env.OTP_HASH_SECRET;
      if (!supabaseUrl || !anonKey || !salt) return json(req, { error: "Mipangilio ya uthibitisho haijakamilika." }, 503);

      const authResponse = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {
        headers: { apikey: anonKey, Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(8000)
      });
      if (!authResponse.ok) return json(req, { error: "Kikao chako kimeisha. Ingia tena." }, 401);
      const user = await authResponse.json();
      if (!user?.id) return json(req, { error: "Kikao chako kimeisha. Ingia tena." }, 401);

      const applicationResult = await pool.query(
        "SELECT id, phone_number, phone_verified_at FROM public.seller_applications WHERE user_id = $1 LIMIT 1",
        [user.id]);
      const application = applicationResult.rows[0] ?? null;
      const profileResult = await pool.query(
        "SELECT phone, phone_verified_at, role FROM public.profiles WHERE id = $1 LIMIT 1", [user.id]);
      const profile = profileResult.rows[0] ?? null;
      const isAdmin = profile?.role === "admin";
      if (!application && !isAdmin) return json(req, { error: "Uthibitisho huu unapatikana kwa akaunti za wauzaji na wasimamizi pekee." }, 403);
      if (isAdmin && !profile?.phone) return json(req, { error: "Hifadhi kwanza namba ya simu kwenye Dashboard ya Admin." }, 400);

      const savedPhone = normalizePhone(isAdmin ? profile.phone : (application.phone_number ?? profile?.phone ?? ""));
      const profilePhone = profile?.phone ? normalizePhone(profile.phone) : null;
      const input = await req.json();
      const phone = normalizePhone(input.phone ?? "");
      if (phone !== savedPhone || (profilePhone && phone !== profilePhone && phone !== savedPhone)) {
        return json(req, { error: "Namba hii haiendani na namba iliyosajiliwa kwenye akaunti yako." }, 403);
      }
      if ((application?.phone_verified_at && !isAdmin) || (profile?.phone_verified_at && profilePhone === phone)) {
        return json(req, { success: true, verified: true, phone, message: "Namba hii tayari imethibitishwa." });
      }

      if (input.action === "send") {
        const recentResult = await pool.query(
          `SELECT id, last_sent_at FROM public.seller_phone_otps
           WHERE user_id = $1 AND phone_e164 = $2 AND verified_at IS NULL
           ORDER BY created_at DESC LIMIT 1`, [user.id, phone]);
        const recent = recentResult.rows[0];
        if (recent && Date.now() - new Date(recent.last_sent_at).getTime() < 60_000) {
          return json(req, { error: "Subiri sekunde 60 kabla ya kuomba OTP nyingine." }, 429);
        }
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
        const codeHash = await hashOtp(user.id, phone, code, salt);
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 5 * 60_000);
        await pool.query(
          `INSERT INTO public.seller_phone_otps
           (user_id, phone_e164, code_hash, expires_at, attempts, last_sent_at)
           VALUES ($1,$2,$3,$4,0,$5)`,
          [user.id, phone, codeHash, expiresAt.toISOString(), now.toISOString()]);
        try {
          await sendSms(phone, "Namba yako ya uthibitisho MaarifaBooks ni " + code +
            ". Itatumika ndani ya dakika 5. Usimpe mtu yeyote.");
        } catch (error) {
          await pool.query(
            "DELETE FROM public.seller_phone_otps WHERE user_id=$1 AND phone_e164=$2 AND code_hash=$3",
            [user.id, phone, codeHash]);
          return json(req, { error: error instanceof Error ? error.message : "SMS haikutumwa." }, 503);
        }
        return json(req, { success: true, message: "OTP imetumwa kwenye namba yako iliyosajiliwa. Itumie ndani ya dakika 5." });
      }

      if (input.action === "verify") {
        const code = String(input.code ?? "").trim();
        if (!/^\d{6}$/.test(code)) return json(req, { error: "Ingiza OTP ya tarakimu 6." }, 400);
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const otpResult = await client.query(
            `SELECT id, code_hash, expires_at, attempts FROM public.seller_phone_otps
             WHERE user_id=$1 AND phone_e164=$2 AND verified_at IS NULL
             ORDER BY created_at DESC LIMIT 1 FOR UPDATE`, [user.id, phone]);
          const otp = otpResult.rows[0];
          if (!otp || new Date(otp.expires_at).getTime() < Date.now()) {
            await client.query("ROLLBACK");
            return json(req, { error: "OTP imeisha muda. Omba nyingine." }, 400);
          }
          if (otp.attempts >= 5) {
            await client.query("ROLLBACK");
            return json(req, { error: "Umefikia kikomo cha majaribio. Omba OTP mpya." }, 429);
          }
          const submittedHash = await hashOtp(user.id, phone, code, salt);
          if (!constantTimeEqual(submittedHash, otp.code_hash)) {
            await client.query("UPDATE public.seller_phone_otps SET attempts=attempts+1 WHERE id=$1", [otp.id]);
            await client.query("COMMIT");
            return json(req, { error: "OTP si sahihi." }, 400);
          }
          const verifiedAt = new Date().toISOString();
          if (!isAdmin && application) {
            await client.query(
              "UPDATE public.seller_applications SET phone_verified_at=$1 WHERE id=$2 AND user_id=$3",
              [verifiedAt, application.id, user.id]);
          }
          await client.query(
            "UPDATE public.profiles SET phone=$1, phone_verified_at=$2 WHERE id=$3",
            [phone, verifiedAt, user.id]);
          const consumed = await client.query(
            "UPDATE public.seller_phone_otps SET verified_at=$1 WHERE id=$2 AND user_id=$3 AND verified_at IS NULL RETURNING id",
            [verifiedAt, otp.id, user.id]);
          if (!consumed.rowCount) {
            await client.query("ROLLBACK");
            return json(req, { error: "OTP hii tayari imetumika. Angalia hali ya namba yako au omba nyingine." }, 409);
          }
          await client.query("COMMIT");
          return json(req, { success: true, verified: true, phone, message: "Hongera! Namba yako imethibitishwa." });
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally {
          client.release();
        }
      }
      return json(req, { error: "Ombi halitambuliki." }, 400);
    } catch (error) {
      return json(req, { error: error instanceof Error ? error.message : "Hitilafu imetokea." }, 400);
    }
  }
};
