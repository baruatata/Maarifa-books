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
  if (!response.ok || data?.success !== true || !data?.data?.message_id) {
    throw new Error("eHub haijakubali kutuma SMS.");
  }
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

      const authResponse = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {
        headers: { apikey: anonKey, Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(8000)
      });
      if (!authResponse.ok) return json({ error: "Session si sahihi. Ingia tena." }, 401);
      const user = await authResponse.json();
      if (!user?.id) return json({ error: "Session si sahihi. Ingia tena." }, 401);

      const input = await req.json();
      const id = String(input.request_id ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Ombi si sahihi." }, 400);

      const requestResult = await pool.query(
        `SELECT id, customer_user_id, customer_name, customer_phone, seller_id, book_id, created_at, status, payment_status
         FROM public.book_coupon_requests WHERE id = $1 LIMIT 1`, [id]);
      const r = requestResult.rows[0];
      if (!r || (r.customer_user_id && r.customer_user_id !== user.id) ||
          (!r.customer_user_id && (user.is_anonymous !== true || Date.now() - new Date(r.created_at).getTime() > 5 * 60_000))) {
        return json({ error: "Huna ruhusa ya ombi hili au muda wa ombi umepita." }, 403);
      }
      if (r.status !== "pending" || r.payment_status !== "unverified") {
        return json({ error: "Ombi hili tayari limeanza kushughulikiwa." }, 409);
      }

      const details = await pool.query(
        `SELECT sa.phone_number AS seller_phone, b.title AS book_title
         FROM public.seller_applications sa
         JOIN public.books b ON b.id = $2
         WHERE sa.user_id = $1 AND sa.status = 'approved'
           AND b.seller_id = sa.user_id AND b.status = 'approved' AND b.price_tzs > 0
         LIMIT 1`,
        [r.seller_id, r.book_id]);
      const d = details.rows[0];
      const sellerTo = normalizePhone(d?.seller_phone);
      const customerTo = normalizePhone(r.customer_phone);
      if (!sellerTo || !/^255[67]\d{8}$/.test(sellerTo)) {
        return json({ error: "Namba ya muuzaji haijapatikana au si sahihi." }, 404);
      }

      const title = String(d.book_title ?? "kitabu");
      const customerName = String(r.customer_name ?? "Mteja");
      const sellerMessage = "MaarifaBooks: Umepokea ombi jipya la coupon ya " + title +
        " kutoka " + customerName + ". Ingia kwenye dashibodi, hakiki malipo kisha mtumie coupon.";

      // Reserve the notification before sending SMS. The unique index makes
      // concurrent/repeated requests idempotent and prevents duplicate SMS.
      const sellerNotice = await pool.query(
        `INSERT INTO public.account_notifications
         (user_id,title,message,notification_type,link_url,sms_status,sms_error,request_id)
         VALUES ($1,$2,$3,'coupon_request','/dashboard/kuponi','pending',NULL,$4)
         ON CONFLICT (request_id,notification_type) WHERE request_id IS NOT NULL DO NOTHING
         RETURNING id`,
        [r.seller_id, "Ombi jipya la coupon",
         "Mteja ameomba coupon ya kitabu " + title + ". Hakiki malipo kabla ya kutengeneza coupon.", id]);
      if (!sellerNotice.rows[0]) {
        return json({ success: true, already_notified: true, seller_sms: false, customer_sms: false });
      }

      let customerNoticeId = null;
      if (r.customer_user_id) {
        const customerNotice = await pool.query(
          `INSERT INTO public.account_notifications
           (user_id,title,message,notification_type,link_url,sms_status,sms_error,request_id)
           VALUES ($1,$2,$3,'coupon_request_received','/dashboard','pending',NULL,$4)
           ON CONFLICT (request_id,notification_type) WHERE request_id IS NOT NULL DO NOTHING
           RETURNING id`,
          [r.customer_user_id, "Ombi lako limepokelewa",
           "Ombi lako la coupon ya kitabu " + title +
           " limepokelewa. Utapokea coupon baada ya muuzaji kuthibitisha malipo.", id]);
        customerNoticeId = customerNotice.rows[0]?.id ?? null;
      }

      let sellerSent = false;
      let sellerError = "SMS haikutumwa.";
      try {
        await sendSms(sellerTo, sellerMessage);
        sellerSent = true;
        sellerError = "";
      } catch (error) {
        sellerError = error instanceof Error ? error.message : sellerError;
      }
      await pool.query(
        "UPDATE public.account_notifications SET sms_status=$1,sms_error=$2 WHERE id=$3",
        [sellerSent ? "sent" : "failed", sellerSent ? null : sellerError, sellerNotice.rows[0].id]);

      let customerSent = false;
      let customerError = "SMS haikutumwa.";
      if (/^255[67]\d{8}$/.test(customerTo)) {
        try {
          await sendSms(customerTo, "MaarifaBooks: Tumepokea ombi lako la coupon ya " + title +
            ". Muuzaji atahakiki malipo na kukutumia coupon kwa SMS.");
          customerSent = true;
          customerError = "";
        } catch (error) {
          customerError = error instanceof Error ? error.message : customerError;
        }
      }
      if (customerNoticeId) {
        await pool.query(
          "UPDATE public.account_notifications SET sms_status=$1,sms_error=$2 WHERE id=$3",
          [customerSent ? "sent" : "failed", customerSent ? null : customerError, customerNoticeId]);
      }

      return json({ success: sellerSent, customer_sms: customerSent, seller_sms: sellerSent });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "SMS hazikutumwa." }, 500);
    }
  }
};
