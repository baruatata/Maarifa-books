"use server";

import { redirect } from "next/navigation";

import { createHash, randomInt } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { sendNeonInternalSms } from "@/lib/neon-functions";

export type CouponActionState = { code?: string; error?: string; smsMessage?: string };

export async function createBookAccessCoupon(_previous: CouponActionState, formData: FormData): Promise<CouponActionState> {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) return { error: "Ingia kwanza kwenye akaunti yako." };

  const bookId = String(formData.get("book_id") ?? "");
  const requestId = String(formData.get("request_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(bookId)) return { error: "Kitabu hakijatambulika." };
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return { error: "Coupon haiwezi kutengenezwa bila ombi halali la mteja." };

  const { data: application } = await supabase.from("seller_applications")
    .select("status").eq("user_id", user.id).maybeSingle();
  if (application?.status !== "approved") return { error: "Akaunti yako ya muuzaji haijaidhinishwa." };

  const { data: book } = await supabase.from("books")
    .select("id,title,price_tzs,status").eq("id", bookId).eq("seller_id", user.id).maybeSingle();
  if (!book || book.status !== "approved" || book.price_tzs <= 0) {
    return { error: "Coupon inaweza kutengenezwa kwa kitabu cha kulipia kilichoidhinishwa pekee." };
  }

  const { data: request } = await supabase.from("book_coupon_requests").select("id,customer_user_id,customer_name,customer_phone")
    .eq("id", requestId).eq("book_id", bookId).eq("seller_id", user.id)
    .eq("status", "pending").eq("payment_status", "received").maybeSingle();
  if (!request) return { error: "Ombi hili halipo, limeshahudumiwa au malipo yake hayajathibitishwa." };

  // Six-digit numeric coupon; hash the exact digits before storing.
  const code = String(randomInt(100000, 1000000));
  const codeHash = createHash("sha256").update(code).digest("hex");

  const { data: couponCreated, error: insertError } = await supabase.rpc("create_book_coupon_for_request", {
    p_request_id: request.id,
    p_code_hash: codeHash,
  });
  if (insertError || couponCreated !== true) {
    if (insertError?.code === "23505") return { error: "Ombi hili tayari lina coupon. Hakikisha hutengenezi nyingine." };
    return { error: insertError?.message || "Imeshindikana kutengeneza coupon. Thibitisha malipo na jaribu tena." };
  }

  const { error: requestError } = await supabase.from("book_coupon_requests")
    .update({ status: "fulfilled", fulfilled_at: new Date().toISOString() })
    .eq("id", request.id).eq("seller_id", user.id).eq("status", "pending");
  if (requestError) {
    return { code, error: "Coupon imetengenezwa. Hifadhi msimbo huu; hali ya ombi haikuweza kusasishwa, hivyo usitengeneze nyingine." };
  }

  let smsMessage = "SMS haikutumwa. Mteja anaweza kutumia msimbo uliopo hapa.";
  if (request.customer_user_id) {
    const { error: notificationError } = await supabase.from("account_notifications").insert({
      user_id: request.customer_user_id,
      request_id: request.id,
      title: "Coupon yako iko tayari",
      message: "Coupon ya kitabu " + bookId + " iko tayari. Msimbo: " + code,
      notification_type: "coupon_received",
      link_url: "/kitabu/" + bookId,
      sms_status: "pending",
    });
    if (!notificationError) smsMessage = "Taarifa imehifadhiwa kwenye kengele ya mteja.";
  }

  const smsResult = await sendNeonInternalSms(
    request.customer_phone,
    "MaarifaBooks: Coupon ya kitabu " + book.title + " ni " + code +
      ". Ingiza msimbo huu kwenye MaarifaBooks ili kufungua kitabu. Usimshirikishe mtu mwingine.",
  );
  if (smsResult.success) {
    smsMessage = "SMS ya coupon imetumwa kwa mteja.";
    if (request.customer_user_id) {
      await supabase.from("account_notifications").update({ sms_status: "sent", sms_error: null })
        .eq("user_id", request.customer_user_id).eq("request_id", request.id).eq("notification_type", "coupon_received").eq("sms_status", "pending");
    }
  } else {
    const reason = smsResult.error || "Huduma ya SMS haijapatikana.";
    smsMessage = "Coupon imetengenezwa lakini SMS haikutumwa: " + reason;
    if (request.customer_user_id) {
      await supabase.from("account_notifications").update({ sms_status: "failed", sms_error: reason })
        .eq("user_id", request.customer_user_id).eq("request_id", request.id).eq("notification_type", "coupon_received").eq("sms_status", "pending");
    }
  }
  return { code, smsMessage };
}

export async function confirmCouponRequestPayment(formData: FormData) {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) redirect("/ingia");
  const requestId = String(formData.get("request_id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) redirect("/dashboard/kuponi");

  const { data, error } = await supabase.from("book_coupon_requests").update({
    payment_status: "received",
    payment_confirmed_at: new Date().toISOString(),
    payment_confirmed_by: user.id
  }).eq("id", requestId).eq("seller_id", user.id).eq("status", "pending").eq("payment_status", "unverified")
    .select("id").maybeSingle();

  if (error || !data) redirect("/dashboard/kuponi?error=" + encodeURIComponent("Malipo hayakuthibitishwa. Hakikisha fedha zimeingia na ombi bado linasubiri."));
  redirect("/dashboard/kuponi?generate=" + encodeURIComponent(requestId) + "#request-" + requestId);
}
