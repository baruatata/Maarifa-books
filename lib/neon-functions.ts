import type { SupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { randomUUID } from "node:crypto";
import { getBetterAuth } from "@/lib/better-auth/server";

type NeonFunctionName =
  | "notifyAdminComplaint"
  | "notifyCustomerCoupon"
  | "notifyCouponRequest"
  | "notifySellerApproval"
  | "notifySellerApplication"
  | "notifyCustomerTicketResponse";

type FunctionResult = {
  data: any;
  error: { message: string } | null;
};

// Auth OTP and internal business notifications have separate Preview switches.
// The legacy Supabase-auth notification functions remain independently locked.
const functionUrls: Record<NeonFunctionName, string | undefined> = {
  notifyAdminComplaint: process.env.NEON_FUNCTION_NOTIFY_ADMIN_COMPLAINT_URL,
  notifyCustomerCoupon: process.env.NEON_FUNCTION_NOTIFY_CUSTOMER_COUPON_URL,
  notifyCouponRequest: process.env.NEON_FUNCTION_NOTIFY_COUPON_REQUEST_URL,
  notifySellerApproval: process.env.NEON_FUNCTION_NOTIFY_SELLER_APPROVAL_URL,
  notifySellerApplication: process.env.NEON_FUNCTION_NOTIFY_SELLER_APPLICATION_URL,
  notifyCustomerTicketResponse: process.env.NEON_FUNCTION_NOTIFY_CUSTOMER_TICKET_RESPONSE_URL,
};

export async function invokeNeonFunction(
  client: Pick<SupabaseClient, "auth">,
  name: NeonFunctionName,
  body: Record<string, unknown>,
): Promise<FunctionResult> {
  if (process.env.NEON_FUNCTIONS_SMS_ENABLED !== "true") {
    return { data: { success: false, error: "SMS za majaribio zimezimwa kwa sasa." }, error: null };
  }

  const url = functionUrls[name];
  if (!url) {
    return { data: null, error: { message: "URL ya Neon Function haijawekwa kwenye mazingira ya Preview." } };
  }

  let accessToken: string | null = null;
  try {
    if (process.env.NEON_BETTER_AUTH_DATA_API_ENABLED === "true") {
      const result = await getBetterAuth().api.getToken({ headers: await headers() });
      accessToken = result?.token ?? null;
    }
  } catch {
    // Legacy Supabase sessions remain supported until the last route is migrated.
  }
  if (!accessToken) {
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (!sessionError) accessToken = session?.access_token ?? null;
  }
  if (!accessToken) return { data: null, error: { message: "Session haipo. Ingia tena." } };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        data,
        error: { message: typeof data?.error === "string" ? data.error : `Neon Function imerudisha HTTP ${response.status}.` },
      };
    }
    return { data, error: null };
  } catch {
    return { data: null, error: { message: "Neon Function haikupatikana. Jaribu tena baadaye." } };
  }
}

export async function sendNeonInternalSms(phoneInput: string, messageInput: string) {
  if (process.env.NEON_INTERNAL_SMS_ENABLED !== "true") {
    return { success: false, error: "SMS za taarifa zimezimwa kwenye Preview kwa sasa." };
  }
  const endpoint = process.env.NEON_BETTER_AUTH_OTP_URL;
  const token = process.env.NEON_BETTER_AUTH_OTP_TOKEN;
  const digits = String(phoneInput ?? "").replace(/\D/g, "");
  const normalized = digits.startsWith("0") && digits.length === 10
    ? "+255" + digits.slice(1)
    : digits.startsWith("255") && digits.length === 12
      ? "+" + digits
      : digits.length === 9 && /^[67]/.test(digits)
        ? "+255" + digits
        : String(phoneInput ?? "");
  const message = String(messageInput ?? "").trim();
  if (!endpoint || !token) return { success: false, error: "Huduma ya SMS haijasanidiwa." };
  if (!/^\+255[67]\d{8}$/.test(normalized) || !message || message.length > 300) {
    return { success: false, error: "Namba au ujumbe wa SMS si sahihi." };
  }
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Maarifa-Better-Auth-OTP": "1",
      },
      body: JSON.stringify({
        type: "notification",
        eventId: randomUUID(),
        phoneNumber: normalized,
        message,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      return { success: false, error: typeof payload.error === "string" ? payload.error : "SMS haikutumwa." };
    }
    return { success: true };
  } catch {
    return { success: false, error: "Huduma ya SMS haipatikani kwa sasa." };
  }
}
