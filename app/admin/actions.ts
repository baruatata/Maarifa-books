"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { invokeNeonFunction } from "@/lib/neon-functions";
import { removeNeonObjects } from "@/lib/neon-storage";
import { getBookStoragePathsForSeller } from "@/lib/neon-catalog";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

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
  const { user: adminUser } = await requireAdmin();
  const email = String(formData.get("seller_email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim().slice(0, 120);
  const storeName = String(formData.get("store_name") ?? "").trim().slice(0, 120);
  const phone = String(formData.get("phone") ?? "").trim().slice(0, 32);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Weka email sahihi ya mtu unayetaka kumsajili."));
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    redirect("/admin?tab=members&error=" + encodeURIComponent("Huduma ya usajili wa Admin haijasanidiwa. Weka SUPABASE_SERVICE_ROLE_KEY kwenye Vercel Production Environment."));
  }

  const adminClient = createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existingProfile, error: profileLookupError } = await adminClient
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

  let userId = existingProfile?.id ?? null;
  let invited = false;

  if (!userId) {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://maarifabooks.vercel.app";
    const redirectTo = new URL("/auth/callback?next=%2Fdashboard", siteUrl).toString();
    const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
      redirectTo,
      data: {
        full_name: fullName,
        phone: phone || null,
        preferred_language: "sw",
      },
    });

    if (inviteError || !inviteData.user) {
      redirect("/admin?tab=members&error=" + encodeURIComponent("Usajili haujakamilika: " + (inviteError?.message || "Imeshindikana kutengeneza akaunti.")));
    }
    userId = inviteData.user.id;
    invited = true;
  }

  const { data: application, error: applicationLookupError } = await adminClient
    .from("seller_applications")
    .select("id,status,store_name,phone_number")
    .eq("user_id", userId)
    .maybeSingle();

  if (applicationLookupError) {
    if (invited && userId) await adminClient.auth.admin.deleteUser(userId);
    redirect("/admin?tab=members&error=" + encodeURIComponent("Imeshindikana kukagua taarifa za duka: " + applicationLookupError.message));
  }

  const effectiveStoreName = storeName || fullName || application?.store_name || email.split("@")[0] || "Duka la MaarifaBooks";
  const effectivePhone = phone || application?.phone_number || "";
  if (application) {
    const { error: applicationError } = await adminClient
      .from("seller_applications")
      .update({
        store_name: effectiveStoreName,
        phone_number: effectivePhone,
        status: "approved",
        reviewed_by: adminUser.id,
        reviewed_at: new Date().toISOString(),
        review_note: "Ameongezwa na Admin kupitia usajili wa moja kwa moja.",
      })
      .eq("id", application.id);
    if (applicationError) {
      if (invited && userId) await adminClient.auth.admin.deleteUser(userId);
      redirect("/admin?tab=members&error=" + encodeURIComponent("Taarifa za duka hazikuhifadhiwa: " + applicationError.message));
    }
  } else {
    const { error: applicationError } = await adminClient
      .from("seller_applications")
      .insert({
        user_id: userId,
        store_name: effectiveStoreName,
        phone_number: phone || "",
        status: "approved",
        reviewed_by: adminUser.id,
        reviewed_at: new Date().toISOString(),
        review_note: "Ameongezwa na Admin kupitia usajili wa moja kwa moja.",
      });
    if (applicationError) {
      if (invited && userId) await adminClient.auth.admin.deleteUser(userId);
      redirect("/admin?tab=members&error=" + encodeURIComponent("Ombi la duka halikuweza kuanzishwa: " + applicationError.message));
    }
  }

  const profileUpdate: Record<string, string | null> = {
    role: "seller",
    seller_status: "approved",
  };
  if (fullName) profileUpdate.full_name = fullName;
  if (phone) profileUpdate.phone = phone;

  const { data: updatedProfile, error: updateError } = await adminClient
    .from("profiles")
    .update(profileUpdate)
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (updateError || !updatedProfile) {
    if (invited && userId) await adminClient.auth.admin.deleteUser(userId);
    redirect("/admin?tab=members&error=" + encodeURIComponent("Akaunti haikuweza kupewa role ya Seller: " + (updateError?.message || "Wasifu haukupatikana.")));
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/wasifu");
  revalidatePath("/");
  redirect("/admin?tab=members&success=" + encodeURIComponent(
    invited
      ? "Akaunti ya Seller imetengenezwa. Mwaliko umetumwa kwenye email; mhusika afungue kiungo kuweka nenosiri."
      : "Akaunti iliyokuwepo imewezeshwa kama Seller."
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
    .from("seller_applications").select("id,user_id,status").eq("id", applicationId).eq("user_id", userId).single();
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

    const { data: smsResult, error: smsError } = await invokeNeonFunction(supabase, "notifySellerApproval", {
      user_id: userId,
    });
    if (smsError || !smsResult?.success) {
      const reason = smsResult?.error || smsError?.message || "Sababu haijajulikana";
      revalidatePath("/admin");
      revalidatePath("/dashboard");
      redirect("/admin?success=" + encodeURIComponent("Muuzaji ameidhinishwa na taarifa ya Dashboard imehifadhiwa. SMS haikutumwa: " + reason));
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
