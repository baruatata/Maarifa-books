import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: corsHeaders });

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  const normalized = digits.startsWith("0") ? "255" + digits.slice(1) : digits.startsWith("255") ? digits : digits.length === 9 ? "255" + digits : digits;
  if (!/^255[6-9]\d{8}$/.test(normalized)) throw new Error("Namba ya simu si sahihi.");
  return normalized;
}

async function hmac(secret: string, payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Ingia kama admin kwanza." }, 401);
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const apiId = Deno.env.get("EHUB_API_ID");
    const secret = Deno.env.get("EHUB_SECRET_KEY");
    const senderId = Deno.env.get("EHUB_OTP_SENDER_UUID");
    if (!url || !serviceKey || !apiId || !secret || !senderId) return json({ error: "Mipangilio ya eHub SMS haijakamilika." }, 503);

    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await db.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Session si sahihi. Ingia tena." }, 401);
    const { data: admin } = await db.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (admin?.role !== "admin") return json({ error: "Ruhusa ya admin inahitajika." }, 403);

    const input = await req.json();
    const ids = Array.isArray(input.user_ids) ? [...new Set(input.user_ids.map((id: unknown) => String(id).trim()))] : [];
    const message = String(input.message ?? "").trim();
    if (!ids.length || ids.length > 100 || ids.some((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) return json({ error: "Chagua muuzaji halali mmoja hadi 100." }, 400);
    if (!message || message.length > 300) return json({ error: "Ujumbe lazima uwe na herufi 1 hadi 300." }, 400);

    const { data: applications, error: lookupError } = await db.from("seller_applications")
      .select("user_id,store_name,phone_number").eq("status", "approved").in("user_id", ids);
    if (lookupError) return json({ error: "Imeshindikana kupata orodha ya wauzaji." }, 500);
    if ((applications ?? []).length !== ids.length) return json({ error: "Baadhi ya akaunti si wauzaji walioidhinishwa." }, 403);

    const profileIds = (applications ?? []).map((seller) => seller.user_id);
    const { data: profiles } = await db.from("profiles").select("id,full_name,phone").in("id", profileIds);
    const profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    const results: { name: string; phone: string; sent: boolean; error?: string }[] = [];
    const requestStartedAt = Date.now();
    for (const seller of applications ?? []) {
      const profile = profilesById.get(seller.user_id);
      const name = profile?.full_name || seller.store_name || "Muuzaji";
      try {
        const to = normalizePhone(String(seller.phone_number || profile?.phone || ""));
        const path = "/api/v1/sms/send";
        const body = JSON.stringify({ to, message, sender_id: senderId });
        const timestamp = String(Math.floor(Date.now() / 1000));
        const signature = await hmac(secret, [timestamp, "POST", path, body].join("\n"));
        const startedAt = Date.now();
        try {
          const response = await fetch("https://sms.ehub.co.tz" + path, {
            method: "POST",
            headers: { Authorization: "Bearer " + apiId, "X-Timestamp": timestamp, "X-Signature": signature, "Content-Type": "application/json", "User-Agent": "MaarifaBooks/1.0", Accept: "application/json" },
            body,
            // Allow for occasional slow provider responses. Do not retry: a timed-out
            // request may still have been accepted by eHub, risking duplicate SMS.
            signal: AbortSignal.timeout(30000),
          });
          const responseText = await response.text();
          let result: Record<string, any> = {};
          try { result = responseText ? JSON.parse(responseText) : {}; } catch { /* preserve HTTP status for diagnostics */ }
          const sent = response.ok && result?.success === true && Boolean(result?.data?.message_id);
          console.info("seller_sms_provider_result", JSON.stringify({
            seller_id: seller.user_id,
            http_status: response.status,
            elapsed_ms: Date.now() - startedAt,
            accepted: sent,
            provider_message_id: result?.data?.message_id ? String(result.data.message_id) : undefined,
          }));
          results.push({ name, phone: to, sent, error: sent ? undefined : String(result?.message ?? ("eHub haijakubali SMS (HTTP " + response.status + ").")) });
        } catch (error) {
          const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
          console.error("seller_sms_provider_error", JSON.stringify({
            seller_id: seller.user_id,
            elapsed_ms: Date.now() - startedAt,
            error_name: error instanceof Error ? error.name : "UnknownError",
            timed_out: timedOut,
          }));
          results.push({
            name,
            phone: to,
            sent: false,
            error: timedOut ? "eHub haikujibu ndani ya sekunde 30. Angalia ripoti kabla ya kutuma tena." : error instanceof Error ? error.message : "SMS haikutumwa.",
          });
        }
      }
    }
    const sent = results.filter((item) => item.sent).length;
    console.info("seller_sms_batch_result", JSON.stringify({ recipient_count: results.length, accepted_count: sent, failed_count: results.length - sent, elapsed_ms: Date.now() - requestStartedAt }));
    return json({ success: sent > 0, sent, failed: results.length - sent, results });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Hitilafu ya kutuma SMS." }, 500);
  }
});
