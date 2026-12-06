import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) return "255" + digits.slice(1);
  if (digits.startsWith("255") && digits.length === 12) return digits;
  if (/^[6-9]\d{8}$/.test(digits)) return "255" + digits;
  throw new Error("Namba ya simu ya muuzaji si sahihi.");
}

async function hmacHex(secret: string, payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function signedEhubRequest(apiId: string, apiSecret: string, method: string, path: string, body = "") {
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
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const apiId = Deno.env.get("EHUB_API_ID");
    const apiSecret = Deno.env.get("EHUB_SECRET_KEY");
    if (!supabaseUrl || !serviceKey || !apiId || !apiSecret) return json({ error: "Mipangilio ya Supabase/eHub haijakamilika." }, 503);

    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await db.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Session si sahihi. Ingia tena." }, 401);
    const { data: adminProfile, error: adminError } = await db.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (adminError || adminProfile?.role !== "admin") return json({ error: "Ruhusa ya admin inahitajika." }, 403);

    const input = await req.json();
    const sellerId = String(input.user_id ?? "");
    if (!sellerId) return json({ error: "Muuzaji hajachaguliwa." }, 400);
    const { data: application, error: appError } = await db.from("seller_applications")
      .select("user_id,phone_number,status").eq("user_id", sellerId).eq("status", "approved").maybeSingle();
    if (appError || !application) return json({ error: "Ombi la muuzaji halijaidhinishwa." }, 404);
    const { data: profile, error: profileError } = await db.from("profiles").select("full_name").eq("id", sellerId).maybeSingle();
    if (profileError) return json({ error: "Imeshindikana kusoma jina la muuzaji." }, 500);

    const listPath = "/api/v1/sender-ids";
    const listResponse = await signedEhubRequest(apiId, apiSecret, "GET", listPath + "?limit=100&page=1");
    const listResult = await listResponse.json().catch(() => ({}));
    if (!listResponse.ok || listResult?.success !== true) return json({ error: listResult?.message ?? "Imeshindikana kuthibitisha hali ya Sender ID eHub." }, 502);
    const senderGroups = ["own", "shared", "public"];
    const senders = senderGroups.flatMap((group) => Array.isArray(listResult?.data?.[group]) ? listResult.data[group] : []);
    const sender = senders.find((item: any) =>
      String(item.sender_name ?? "").trim().toLowerCase() === "maarifabook" &&
      String(item.status ?? "").trim().toLowerCase() === "approved"
    );
    if (!sender?.id) return json({ error: "Sender ID Maarifabook bado haijaidhinishwa na eHub. SMS itaanza kujitumwa baada ya idhini." }, 503);

    const phone = normalizePhone(String(application.phone_number ?? ""));
    const name = String(profile?.full_name ?? "Muuzaji").trim() || "Muuzaji";
    const message = "Hongera " + name + "! Ombi lako la kuwa muuzaji MaarifaBooks limeidhinishwa. Duka lako sasa limewezeshwa. Ingia kwenye dashibodi: https://maarifabooks.vercel.app/dashboard";
    const path = "/api/v1/sms/send";
    const body = JSON.stringify({ to: phone, message, sender_id: sender.id });
    const response = await signedEhubRequest(apiId, apiSecret, "POST", path, body);
    const result = await response.json().catch(() => ({}));
    const data = result?.data ?? {};
    if (!response.ok || result?.success !== true || !data?.message_id) {
      console.error("eHub seller approval SMS failed", response.status, result?.message ?? "unknown");
      return json({ error: result?.message ?? "eHub haijakubali kutuma SMS." }, 502);
    }
    return json({ success: true, message_id: data.message_id, status: data.status ?? "sent", cost: data.cost ?? null });
  } catch (error) {
    console.error("notify-seller-approval error", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "SMS haikutumwa." }, 500);
  }
});
