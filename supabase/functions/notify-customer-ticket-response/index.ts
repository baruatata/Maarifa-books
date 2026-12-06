import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) return "255" + digits.slice(1);
  if (digits.startsWith("255") && digits.length === 12) return digits;
  if (/^[6-9]\d{8}$/.test(digits)) return "255" + digits;
  throw new Error("Namba ya simu ya mteja si sahihi.");
}

async function hmacHex(secret: string, payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function ehubRequest(apiId: string, apiSecret: string, method: string, path: string, body = "") {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await hmacHex(apiSecret, [timestamp, method, path, body].join("\n"));
  return fetch("https://sms.ehub.co.tz" + path, {
    method,
    headers: {
      Authorization: "Bearer " + apiId,
      "X-Timestamp": timestamp,
      "X-Signature": signature,
      "Content-Type": "application/json",
      "User-Agent": "MaarifaBooks/1.0",
      Accept: "application/json",
    },
    ...(method === "POST" ? { body } : {}),
    signal: AbortSignal.timeout(8000),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Ingia kama admin kwanza." }, 401);
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const apiId = Deno.env.get("EHUB_API_ID");
    const apiSecret = Deno.env.get("EHUB_SECRET_KEY");
    if (!url || !serviceKey || !apiId || !apiSecret) return json({ error: "Mipangilio ya Supabase/eHub haijakamilika." }, 503);

    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return json({ error: "Session si sahihi. Ingia tena." }, 401);
    const { data: admin, error: adminError } = await db.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
    if (adminError || admin?.role !== "admin") return json({ error: "Ruhusa ya admin inahitajika." }, 403);

    const input = await req.json();
    const ticketId = String(input.ticket_id ?? "");
    if (!ticketId) return json({ error: "Ombi halijachaguliwa." }, 400);
    const { data: ticket, error: ticketError } = await db.from("support_tickets")
      .select("id,user_id,reference_code,sms_notifications_consented").eq("id", ticketId).maybeSingle();
    if (ticketError || !ticket) return json({ error: "Ombi halijapatikana." }, 404);
    if (!ticket.sms_notifications_consented) return json({ success: true, skipped: true, reason: "no_sms_consent" });
    const { data: customer, error: customerError } = await db.from("profiles").select("phone").eq("id", ticket.user_id).maybeSingle();
    if (customerError || !customer?.phone) return json({ error: "Namba ya simu ya mteja haipo kwenye akaunti." }, 422);

    const listPath = "/api/v1/sender-ids";
    const listResponse = await ehubRequest(apiId, apiSecret, "GET", listPath + "?limit=100&page=1");
    const listResult = await listResponse.json().catch(() => ({}));
    if (!listResponse.ok || listResult?.success !== true) return json({ error: listResult?.message ?? "Imeshindikana kuthibitisha Sender ID ya eHub." }, 502);
    const senders = ["own", "shared", "public"].flatMap((group) => Array.isArray(listResult?.data?.[group]) ? listResult.data[group] : []);
    const sender = senders.find((item: any) =>
      String(item.sender_name ?? "").trim().toLowerCase() === "maarifabook" &&
      String(item.status ?? "").trim().toLowerCase() === "approved"
    );
    if (!sender?.id) return json({ error: "Sender ID Maarifabook bado haijaidhinishwa na eHub." }, 503);

    const phone = normalizePhone(String(customer.phone));
    const message = String(input.message ?? "").trim().slice(0, 300);
    if (!message) return json({ error: "Ujumbe wa SMS haupo." }, 400);
    const path = "/api/v1/sms/send";
    const body = JSON.stringify({ to: phone, message, sender_id: sender.id });
    const response = await ehubRequest(apiId, apiSecret, "POST", path, body);
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success !== true || !result?.data?.message_id) {
      console.error("eHub customer ticket SMS failed", response.status, result?.message ?? "unknown");
      return json({ error: result?.message ?? "eHub haijakubali kutuma SMS." }, 502);
    }
    return json({ success: true, message_id: result.data.message_id, status: result.data.status ?? "sent" });
  } catch (error) {
    console.error("notify-customer-ticket-response error", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "SMS haikutumwa." }, 500);
  }
});