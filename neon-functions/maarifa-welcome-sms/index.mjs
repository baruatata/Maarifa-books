import { Pool } from "pg";
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
function normalizePhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  const normalized = digits.startsWith("0") && digits.length === 10 ? "255" + digits.slice(1)
    : digits.startsWith("255") && digits.length === 12 ? digits
    : /^[67]\d{8}$/.test(digits) ? "255" + digits : "";
  if (!/^255[67]\d{8}$/.test(normalized)) throw new Error("Namba ya simu si sahihi.");
  return normalized;
}
async function hmac(secret, payload) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
async function sendSms(to, message) {
  const api = process.env.EHUB_API_ID, secret = process.env.EHUB_SECRET_KEY, sender = process.env.EHUB_OTP_SENDER_UUID;
  if (!api || !secret || !sender) throw new Error("Mipangilio ya eHub haijakamilika.");
  const path = "/api/v1/sms/send", body = JSON.stringify({ to, message, sender_id: sender });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await hmac(secret, [timestamp, "POST", path, body].join("\n"));
  const response = await fetch("https://sms.ehub.co.tz" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + api, "X-Timestamp": timestamp, "X-Signature": signature, "Content-Type": "application/json", "User-Agent": "MaarifaBooks/1.0", Accept: "application/json" },
    body, signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success !== true || typeof data?.data?.message_id !== "string") throw new Error("SMS provider rejected the request.");
  return data.data;
}
export default {
  async fetch(request) {
    // Safe GET health check: verifies database connection and required tables only.
    if (request.method === "GET") {
      try {
        const check = await pool.query(`
          SELECT
            to_regclass('public.profiles') IS NOT NULL AS profiles_ready,
            to_regclass('public.welcome_sms_deliveries') IS NOT NULL AS deliveries_ready
        `);
        const ready = check.rows[0]?.profiles_ready === true && check.rows[0]?.deliveries_ready === true;
        return json({ ok: ready, service: "maariwelcome", database: ready ? "connected" : "schema_not_ready" }, ready ? 200 : 503);
      } catch {
        return json({ ok: false, service: "maariwelcome", database: "unavailable" }, 503);
      }
    }
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    let userId = "";
    let reserved = false;
    try {
      const input = await request.json();
      userId = String(input.user_id ?? "");
      const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || !token) return json({ error: "Unauthorized" }, 401);
      const authResponse = await fetch(process.env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/user", {
        headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(8000),
      });
      if (!authResponse.ok) return json({ error: "Session si sahihi." }, 401);
      const authUser = await authResponse.json();
      if (authUser?.id !== userId || authUser?.user_metadata?.sms_welcome_consent !== true || !authUser?.phone_confirmed_at || !authUser?.phone) {
        return json({ error: "Ridhaa au uthibitisho wa namba ya simu haujapatikana." }, 403);
      }
      normalizePhone(authUser.phone);
      const profile = await pool.query("SELECT id FROM public.profiles WHERE id = $1 LIMIT 1", [userId]);
      if (!profile.rows[0]) return json({ error: "Account profile not found" }, 404);

      // Explicit test mode validates auth, consent, phone and profile only.
      // It performs no database writes and cannot call the SMS provider.
      if (input.test_mode === true) {
        return json({ ok: true, test_mode: true, validated: true, sms_sent: false, database_write: false });
      }

      const phone = normalizePhone(authUser.phone);
      const claim = await pool.query(
        "INSERT INTO public.welcome_sms_deliveries(user_id, phone_number, status) VALUES($1, $2, 'pending') ON CONFLICT(user_id) DO NOTHING RETURNING user_id",
        [userId, phone],
      );
      if (!claim.rowCount) {
        const previous = await pool.query("SELECT status FROM public.welcome_sms_deliveries WHERE user_id = $1", [userId]);
        return json({ ok: true, already_processed: true, status: previous.rows[0]?.status ?? "pending" });
      }
      reserved = true;
      const message = "Karibu MaarifaBooks! Akaunti yako imethibitishwa. Tembelea maarifabooks.vercel.app kusoma na kujifunza. Asante kwa kujiunga nasi.";
      const result = await sendSms(phone, message);
      await pool.query("UPDATE public.welcome_sms_deliveries SET status = 'sent', provider_message_id = $2, sent_at = now() WHERE user_id = $1", [userId, result.message_id]);
      return json({ ok: true, provider_status: typeof result.status === "string" ? result.status : "accepted" });
    } catch (error) {
      if (reserved && userId) {
        await pool.query("DELETE FROM public.welcome_sms_deliveries WHERE user_id = $1 AND status = 'pending'", [userId]).catch(() => {});
      }
      return json({ error: error instanceof Error ? error.message : "Welcome SMS failed" }, 500);
    }
  },
};
