import { createHmac } from "node:crypto";
import { Pool } from "pg";

let pool;

function getPool() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("OTP rate-limit database is not configured.");
  pool = new Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: { rejectUnauthorized: true },
  });
  return pool;
}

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

async function reserveDelivery(eventId, phone, limit) {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [phone]);

    const existing = await client.query(
      "select status from better_auth.otp_delivery where event_id = $1 limit 1",
      [eventId],
    );
    if (existing.rows[0]?.status === "sent") {
      await client.query("commit");
      return "duplicate";
    }
    if (existing.rows[0]?.status === "pending") {
      await client.query("commit");
      return "pending";
    }

    const recent = await client.query(
      `select count(*)::int as total
         from better_auth.otp_delivery
        where phone_number = $1
          and created_at > now() - interval '1 minute'
          and status in ('pending', 'sent')`,
      [phone],
    );
    if (Number(recent.rows[0]?.total ?? 0) >= limit) {
      await client.query("rollback");
      return "rate_limited";
    }

    if (existing.rows[0]) {
      await client.query(
        "update better_auth.otp_delivery set status = 'pending', created_at = now(), sent_at = null where event_id = $1",
        [eventId],
      );
    } else {
      await client.query(
        "insert into better_auth.otp_delivery (event_id, phone_number, status) values ($1, $2, 'pending')",
        [eventId, phone],
      );
    }
    await client.query("commit");
    return "reserved";
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function finishDelivery(eventId, status) {
  await getPool().query(
    "update better_auth.otp_delivery set status = $2, sent_at = case when $2 = 'sent' then now() else null end where event_id = $1",
    [eventId, status],
  );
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
    if (!/^[0-9a-f-]{36}$/i.test(eventId) || !/^\+255[67]\d{8}$/.test(phone)) {
      return json({ error: "Invalid OTP delivery payload" }, 400);
    }
    if (type === "notification" ? (!message || message.length > 300) : !/^\d{6}$/.test(code)) {
      return json({ error: "Invalid SMS message" }, 400);
    }

    const reservation = await reserveDelivery(eventId, phone, type === "notification" ? 5 : 2);
    if (reservation === "duplicate") return new Response(null, { status: 204 });
    if (reservation === "pending") return json({ error: "Ombi la SMS linaendelea." }, 429);
    if (reservation === "rate_limited") return json({ error: "Subiri kidogo kabla ya kutuma SMS nyingine." }, 429);

    const sms = type === "notification"
      ? message
      : "Msimbo wako wa kuingia MaarifaBooks ni " + code + ". Utatumika ndani ya dakika 5. Usimpe mtu yeyote.";
    try {
      await sendSms(phone.slice(1), sms);
      await finishDelivery(eventId, "sent");
    } catch (error) {
      await finishDelivery(eventId, "failed").catch(() => {});
      throw error;
    }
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
