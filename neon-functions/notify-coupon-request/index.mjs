import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json" }
});

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sendSms(to, message) {
  const apiId = process.env.EHUB_API_ID;
  const secret = process.env.EHUB_SECRET_KEY;
  const senderId = process.env.EHUB_OTP_SENDER_UUID;
  if (!apiId || !secret || !senderId) throw new Error("SMS configuration is incomplete");
  const path = "/api/v1/sms/send";
  const body = JSON.stringify({ to, message, sender_id: senderId });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await hmacHex(secret, [timestamp, "POST", path, body].join("\n"));
  const response = await fetch("https://sms.ehub.co.tz" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiId, "X-Timestamp": timestamp,
      "X-Signature": signature, "Content-Type": "application/json",
      "User-Agent": "MaarifaBooks/1.0", Accept: "application/json"
    },
    body, signal: AbortSignal.timeout(8000)
  });
  const data = await response.json().catch(() => ({}));
  return response.ok && data?.success === true && !!data?.data?.message_id;
}

function normalizePhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) return "255" + digits.slice(1);
  if (digits.startsWith("255") && digits.length === 12) return digits;
  if ((digits.startsWith("7") || digits.startsWith("6")) && digits.length === 9) return "255" + digits;
  return "";
}

export default {
  async fetch(req) {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    try {
      const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!token) return json({ error: "Session haipo." }, 401);
      const supabaseUrl = process.env.SUPABASE_URL;
      const anonKey = process.env.SUPABASE_ANON_KEY;
      if (!supabaseUrl || !anonKey) return json({ error: "Auth configuration is incomplete." }, 503);

      let user = null;
      const authResponse = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {
        headers: { apikey: anonKey, Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(8000)
      });
      if (authResponse.ok) user = await authResponse.json();

      const input = await req.json();
      const id = String(input.request_id ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Ombi si sahihi." }, 400);

      const requestResult = await pool.query(
        `SELECT id, customer_user_id, customer_name, customer_phone, seller_id, book_id, created_at
         FROM public.book_coupon_requests WHERE id = $1 LIMIT 1`, [id]);
      const r = requestResult.rows[0];
      if (!r || (r.customer_user_id && r.customer_user_id !== user?.id) ||
          (!r.customer_user_id && Date.now() - new Date(r.created_at).getTime() > 5 * 60_000)) {
        return json({ error: "Huna ruhusa ya ombi hili au muda wa ombi umepita." }, 403);
      }

      const details = await pool.query(
        `SELECT sa.phone_number AS seller_phone, b.title AS book_title, p.full_name AS seller_name
         FROM public.seller_applications sa
         LEFT JOIN public.books b ON b.id = $2
         LEFT JOIN public.profiles p ON p.id = sa.user_id
         WHERE sa.user_id = $1 AND sa.status = 'approved' LIMIT 1`,
        [r.seller_id, r.book_id]);
      const d = details.rows[0];
      const sellerTo = normalizePhone(d?.seller_phone);
      const customerTo = normalizePhone(r.customer_phone);
      if (!sellerTo || !/^255[67]\d{8}$/.test(sellerTo)) {
        return json({ error: "Namba ya muuzaji haijapatikana au si sahihi." }, 404);
      }

      const title = String(d?.book_title ?? "kitabu");
      const customerName = String(r.customer_name ?? "Mteja");
      const sellerMessage = "MaarifaBooks: Umepokea ombi jipya la coupon ya " + title +
        " kutoka " + customerName + ". Ingia kwenye dashibodi, hakiki malipo kisha mtumie coupon.";
      const sellerSent = await sendSms(sellerTo, sellerMessage);
      await pool.query(
        `INSERT INTO public.account_notifications
         (user_id,title,message,notification_type,link_url,sms_status,sms_error)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [r.seller_id, "Ombi jipya la coupon",
         "Mteja ameomba coupon ya kitabu " + title + ". Hakiki malipo kabla ya kutengeneza coupon.",
         "coupon_request", "/dashboard/kuponi", sellerSent ? "sent" : "failed",
         sellerSent ? null : "SMS haikutumwa."]);

      let customerSent = false;
      if (/^255[67]\d{8}$/.test(customerTo)) {
        customerSent = await sendSms(customerTo,
          "MaarifaBooks: Tumepokea ombi lako la coupon ya " + title +
          ". Muuzaji atahakiki malipo na kukutumia coupon kwa SMS.");
      }
      if (r.customer_user_id) {
        await pool.query(
          `INSERT INTO public.account_notifications
           (user_id,title,message,notification_type,link_url,sms_status,sms_error)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [r.customer_user_id, "Ombi lako limepokelewa",
           "Ombi lako la coupon ya kitabu " + title +
           " limepokelewa. Utapokea coupon baada ya muuzaji kuthibitisha malipo.",
           "coupon_request_received", "/dashboard", customerSent ? "sent" : "failed",
           customerSent ? null : "SMS haikutumwa."]);
      }
      return json({ success: sellerSent, customer_sms: customerSent, seller_sms: sellerSent });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "SMS hazikutumwa." }, 500);
    }
  }
};
