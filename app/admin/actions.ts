"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { findBetterAuthUserIdByEmail, getBetterAuth } from "@/lib/better-auth/server";
import { sendNeonInternalSms } from "@/lib/neon-functions";
import { removeNeonObjects } from "@/lib/neon-storage";
import { getBookStoragePathsForSeller } from "@/lib/neon-catalog";

async function requireAdmin() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) redirect("/ingia");
  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (error || profile?.role !== "admin") redirect("/dashboard?error=Huna+ruhusa+ya+admin");
  return { supabase, user };
}


export async function promoteMaarifabooksAdmin(formData: FormData) {
  const { supabase } = await requireAdmin();
  const userId = String(formData.get("user_id") ?? "").trim();
  if (!userId) redirect("/admin?error=Akaunti+haijachaguliwa");

  const targetEmail = "maarifabooks55@gmail.com";
  const { data: target, error: lookupError } = await supabase
    .from("profiles").select("id,email,role").eq("id", userId).eq("email", targetEmail).single();
  if (lookupError || !target) redirect("/admin?error=Akaunti+ya+MaarifaBooks+haijapatikana");
  if (target.role === "admin") redirect("/admin?success=Akaunti+ya+MaarifaBooks+tayari+ni+Admin");

  const { error } = await supabase.from("profiles").update({ role: "admin" }).eq("id", target.id).eq("email", targetEmail);
  if (error) redirect("/admin?error=" + encodeURIComponent("Imeshindikana kubadilisha nafasi: " + error.message));

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  redirect("/admin?success=Akaunti+ya+MaarifaBooks+imekuwa+Admin");
}


export async function restoreSellerByEmail(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const email = String(formData.get("seller_email") ?? "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Weka email sahihi ya muuzaji"));
  }

  const { data: profile, error: lookupError } = await supabase
    .from("profiles")
    .select("id,email,role")
    .ilike("email", email)
    .maybeSingle();

  if (lookupError) redirect("/admin?tab=members&error=" + encodeURIComponent("Imeshindikana kutafuta akaunti: " + lookupError.message));
  if (!profile) redirect("/admin?tab=members&error=" + encodeURIComponent("Akaunti haipo tena. Muuzaji anatakiwa kujisajili tena kwa email hii, kisha utamrejesha hapa Admin."));
  if (profile.role === "admin") redirect("/admin?tab=members&error=" + encodeURIComponent("Akaunti ya Admin haiwezi kubadilishwa kuwa Seller hapa."));

  const { error: profileError } = await supabase.from("profiles").update({ role: "seller", seller_status: "approved" }).eq("id", profile.id);
  if (profileError) redirect("/admin?tab=members&error=" + encodeURIComponent("Imeshindikana kurejesha nafasi ya muuzaji: " + profileError.message));

  const { data: application } = await supabase.from("seller_applications").select("id,status").eq("user_id", profile.id).maybeSingle();
  if (application && application.status !== "approved") {
    const { error: applicationError } = await supabase.from("seller_applications").update({ status: "approved", reviewed_by: user.id, reviewed_at: new Date().toISOString(), review_note: "Imerejeshwa na Admin kupitia mfumo wa kurejesha muuzaji." }).eq("id", application.id);
    if (applicationError) redirect("/admin?tab=members&success=" + encodeURIComponent("Role ya Seller imerejeshwa, lakini ombi la zamani halikuweza kusasishwa: " + applicationError.message));
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/");
  redirect("/admin?tab=members&success=" + encodeURIComponent("Akaunti imepewa tena role ya Seller na idhini ya uuzaji."));
}

export async function createSellerByAdmin(formData: FormData) {
  const { supabase, user: adminUser } = await requireAdmin();
  const email = String(formData.get("seller_email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim().slice(0, 120);
  const storeName = String(formData.get("store_name") ?? "").trim().slice(0, 120);
  const phone = String(formData.get("phone") ?? "").trim().slice(0, 32);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Weka email sahihi ya mtu unayetaka kumsajili."));
  }
  if (!phone || phone.replace(/\D/g, "").length < 9) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Weka namba sahihi ya simu ya muuzaji."));
  }

  const { data: existingProfile, error: profileLookupError } = await supabase
    .from("profiles")
    .select("id,email,role")
    .ilike("email", email)
    .maybeSingle();

  if (profileLookupError) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Imeshindikana kukagua email: " + profileLookupError.message));
  }
  if (existingProfile?.role === "admin") {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Email hii tayari ni ya Admin; haiwezi kusajiliwa kama Seller."));
  }

  let userId = await findBetterAuthUserIdByEmail(email);
  if (existingProfile && (!userId || userId !== existingProfile.id)) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Akaunti hii ya zamani bado haijaunganishwa salama na Neon Auth. Inahitaji ukaguzi wa uhamisho kabla ya kubadilishwa kuwa Seller."));
  }

  let invited = false;
  let inviteEmailFailed = false;
  if (!userId) {
    if (existingProfile) {
      redirect("/admin?tab=members&error=" + encodeURIComponent("Akaunti hii inahitaji kuunganishwa na Neon Auth kwanza."));
    }
    const origin = process.env.BETTER_AUTH_URL ||
      (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "https://maarifabooks.vercel.app");
    try {
      const requestHeaders = await headers();
      const created = await getBetterAuth().api.signUpEmail({
        body: {
          name: fullName || email.split("@")[0] || "Muuzaji MaarifaBooks",
          email,
          password: randomBytes(32).toString("base64url"),
          phone,
          preferredLanguage: "sw",
          smsWelcomeConsent: false,
          callbackURL: new URL("/dashboard", origin).toString(),
        },
        headers: requestHeaders,
      });
      userId = (created as any)?.user?.id ?? (created as any)?.id ?? null;
      if (userId) {
        await getBetterAuth().api.sendVerificationEmail({
          body: { email, callbackURL: new URL("/dashboard", origin).toString() },
          headers: requestHeaders,
        });
        invited = true;
      }
    } catch {
      // A verification email provider may fail after the identity is created.
      // Re-read Neon before deciding whether the operation truly failed.
      userId = await findBetterAuthUserIdByEmail(email);
      inviteEmailFailed = Boolean(userId);
    }
  }

  if (!userId) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Neon Auth haikuweza kutengeneza akaunti. Hakikisha email delivery imeunganishwa."));
  }

  const { data: profile, error: newProfileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (newProfileError || !profile) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Akaunti ya Neon imeundwa lakini wasifu haujapatikana. Usijaribu kusajili email hiyo tena; kagua uhamisho kwanza."));
  }

  const effectiveStoreName = storeName || fullName || email.split("@")[0] || "Duka la MaarifaBooks";
  const { error: approvalError } = await supabase.rpc("admin_create_seller", {
    p_user_id: userId,
    p_store_name: effectiveStoreName,
    p_phone: phone,
    p_full_name: fullName || null,
    p_admin_id: adminUser.id,
  });
  if (approvalError) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Akaunti imetengenezwa lakini duka halikuwezeshwa: " + approvalError.message));
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/wasifu");
  revalidatePath("/");
  redirect("/admin?tab=members&success=" + encodeURIComponent(
    invited
      ? "Akaunti ya Seller imetengenezwa. Kiungo cha kuthibitisha email kimetumwa; mhusika athibitishe email kisha aingie."
      : inviteEmailFailed
        ? "Akaunti imetengenezwa na duka limewezeshwa, lakini kiungo cha email hakikutumwa. Tumia ukurasa wa login kutuma kiungo cha uthibitisho tena."
        : "Akaunti iliyokuwepo kwenye mfumo imewezeshwa kama Seller."
  ));
}

export async function reviewSeller(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const applicationId = String(formData.get("application_id") ?? "");
  const userId = String(formData.get("user_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("review_note") ?? "").trim().slice(0, 1000);
  if (!applicationId || !userId || !["approved", "rejected"].includes(decision)) {
    redirect("/admin?error=Taarifa+za+ombi+si+sahihi");
  }

  const { data: application, error: lookupError } = await supabase
    .from("seller_applications").select("id,user_id,status,phone_number").eq("id", applicationId).eq("user_id", userId).single();
  if (lookupError || !application) redirect("/admin?error=Ombi+halijapatikana");
  if (application.status !== "pending") redirect("/admin?error=Ombi+hili+tayari+limeshughulikiwa");

  const { error: appError } = await supabase.from("seller_applications").update({
    status: decision,
    reviewed_by: user.id,
    reviewed_at: new Date().toISOString(),
    review_note: note || null,
  }).eq("id", applicationId);
  if (appError) redirect("/admin?error=" + encodeURIComponent(appError.message));

  const { error: profileError } = await supabase.from("profiles").update({
    seller_status: decision,
    ...(decision === "approved" ? { role: "seller" } : {}),
  }).eq("id", userId);
  if (profileError) redirect("/admin?error=Ombi+limesasishwa+lakini+hali+ya+akaunti+haikubadilika%3A+" + encodeURIComponent(profileError.message));

  if (decision === "approved") {
    const { error: notificationError } = await supabase.from("seller_notifications").insert({
      user_id: userId,
      title: "Hongera! Umeidhinishwa kuwa muuzaji",
      message: "Ombi lako la kujiunga na MaarifaBooks limeidhinishwa. Duka lako sasa limewezeshwa. Fungua dashibodi yako kuanza kupakia na kusimamia vitabu.",
      notification_type: "seller_approval",
    });
    if (notificationError) redirect("/admin?error=" + encodeURIComponent("Muuzaji ameidhinishwa lakini taarifa ya Dashboard haikutumwa: " + notificationError.message));

    const smsResult = await sendNeonInternalSms(
      application.phone_number,
      "Hongera! Ombi lako la kuwa muuzaji MaarifaBooks limeidhinishwa. Duka lako limewezeshwa. Ingia kwenye dashibodi kuanza kusimamia vitabu.",
    );
    if (!smsResult.success) {
      revalidatePath("/admin");
      revalidatePath("/dashboard");
      redirect("/admin?success=" + encodeURIComponent("Muuzaji ameidhinishwa na taarifa ya Dashboard imehifadhiwa. SMS haikutumwa: " + (smsResult.error || "Sababu haijajulikana")));
    }
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/");
  redirect("/admin?success=Uamuzi+wa+muuzaji+umehifadhiwa");
}

export async function reviewBook(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const bookId = String(formData.get("book_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("rejection_note") ?? "").trim().slice(0, 1000);
  if (!bookId || !["approved", "rejected"].includes(decision)) redirect("/admin?error=Taarifa+za+kitabu+si+sahihi");

  const { data: book, error: bookLookupError } = await supabase.from("books")
    .select("id,seller_id,price_tzs,status").eq("id", bookId).eq("status", "pending").single();
  if (bookLookupError || !book) redirect("/admin?error=Kitabu+hakijapatikana");
  const bookPaths = await getBookStoragePathsForSeller(bookId, book.seller_id);
  if (decision === "approved" && (!bookPaths?.file_path || !bookPaths?.cover_path || (book.price_tzs > 0 && !bookPaths?.preview_path))) {
    redirect("/admin?error=Kitabu+cha+kulipia+kinahitaji+faili+kamili%2C+sampuli+ya+bure+na+jalada");
  }

  const update = decision === "approved"
    ? { status: "approved", approved_by: user.id, approved_at: new Date().toISOString(), rejection_note: null }
    : { status: "rejected", approved_by: null, approved_at: null, rejection_note: note || "Hakijaidhinishwa na msimamizi." };

  const { error } = await supabase.from("books").update(update).eq("id", bookId).eq("status", "pending");
  if (error) redirect("/admin?error=" + encodeURIComponent(error.message));

  revalidatePath("/admin");
  revalidatePath("/");
  redirect("/admin?success=Uamuzi+wa+kitabu+umehifadhiwa");
}


export async function removeBookFromLibrary(formData: FormData) {
  const { supabase } = await requireAdmin();
  const bookId = String(formData.get("book_id") ?? "");
  if (!bookId) redirect("/admin?error=Kitabu+hakijachaguliwa");
  const { data: book, error: lookupError } = await supabase.from("books").select("id,seller_id").eq("id", bookId).maybeSingle();
  if (lookupError || !book) redirect("/admin?error=Kitabu+hakijapatikana");
  const bookPaths = await getBookStoragePathsForSeller(bookId, book.seller_id);
  const { count, error: salesError } = await supabase.from("order_items").select("id", { count: "exact", head: true }).eq("book_id", bookId);
  if (salesError) redirect("/admin?error=Imeshindikana+kukagua+historia+ya+kitabu");
  if ((count ?? 0) > 0) {
    const { error } = await supabase.from("books").update({ status: "archived" }).eq("id", bookId);
    if (error) redirect("/admin?error=" + encodeURIComponent(error.message));
    revalidatePath("/admin"); revalidatePath("/");
    redirect("/admin?success=Kitabu+kimeondolewa+kwenye+maktaba%2C+historia+imehifadhiwa");
  }
  const { error } = await supabase.from("books").delete().eq("id", bookId);
  if (error) redirect("/admin?error=" + encodeURIComponent(error.message));
  const paths = [bookPaths?.file_path, bookPaths?.preview_path, bookPaths?.cover_path].filter(Boolean) as string[];
  if (paths.length) await removeNeonObjects(paths);
  revalidatePath("/admin"); revalidatePath("/");
  redirect("/admin?success=Kitabu+kimefutwa+kabisa");
}

export async function sendBulkSellerSms(userIds: string[], message: string) {
  const { supabase } = await requireAdmin();
  const ids = Array.from(new Set((Array.isArray(userIds) ? userIds : []).filter((id) =>
    /^[0-9a-f-]{36}$/i.test(id),
  ))).slice(0, 100);
  const body = String(message ?? "").trim();
  if (!ids.length || !body || body.length > 300) {
    return { success: false, error: "Chagua wauzaji na andika ujumbe usiozidi herufi 300." };
  }

  const { data: sellers, error } = await supabase
    .from("seller_applications")
    .select("user_id,phone_number,store_name")
    .in("user_id", ids)
    .eq("status", "approved");
  if (error) return { success: false, error: error.message };

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id,full_name")
    .in("id", ids);
  const names = new Map((profiles ?? []).map((profile: any) => [profile.id, profile.full_name || "Muuzaji"]));
  const results = await Promise.all((sellers ?? []).map(async (seller: any) => {
    const result = await sendNeonInternalSms(seller.phone_number, body);
    return {
      name: names.get(seller.user_id) || seller.store_name || "Muuzaji",
      phone: seller.phone_number,
      sent: result.success,
      error: result.success ? undefined : result.error,
    };
  }));
  const sent = results.filter((item) => item.sent).length;
  return { success: true, sent, failed: results.length - sent, results };
}
