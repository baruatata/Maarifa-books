import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function categoryFor(message: string) {
  const q = message.toLowerCase();
  if (/malip|kulip|muamala|muuzaji|payment|paid|transaction/.test(q)) return "payment";
  if (/kitabu hakifung|sijapata kitabu|coupon|kupon|book access|cannot open/.test(q)) return "book_access";
  if (/kurasa|ubora|makosa ya kitabu|pages|quality/.test(q)) return "book_quality";
  if (/akaunti|kuingia|nenosiri|password|account|login/.test(q)) return "account";
  return "other";
}

export async function POST(request: NextRequest) {
  let body: { message?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ujumbe haukusomeka." }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim().slice(0, 4900) : "";
  if (message.length < 3) {
    return NextResponse.json({ error: "Andika ujumbe wenye maelezo zaidi." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Ingia kwenye akaunti ili kutuma ujumbe kwa Admin." }, { status: 401 });
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles").select("role").eq("id", user.id).single();
  if (profileError || !profile) {
    return NextResponse.json({ error: "Imeshindikana kuthibitisha akaunti yako." }, { status: 403 });
  }

  const storedBody = "Ujumbe uliotumwa kupitia Maarifa AI:\n\n" + message;

  if (profile.role === "buyer") {
    const subject = (message.split(/[\\n.!?]/)[0] || "Maoni kupitia Maarifa AI").trim().slice(0, 120);
    const { data: ticket, error: ticketError } = await supabase.from("support_tickets").insert({
      user_id: user.id,
      category: categoryFor(message),
      subject: subject.length >= 3 ? subject : "Maoni kupitia Maarifa AI",
    }).select("id,reference_code").single();

    if (ticketError || !ticket) {
      console.error("Maarifa AI support ticket create failed", ticketError?.message);
      return NextResponse.json({ error: "Ombi halikuweza kuhifadhiwa. Tafadhali jaribu tena." }, { status: 500 });
    }

    const { error: messageError } = await supabase.from("support_ticket_messages").insert({
      ticket_id: ticket.id,
      sender_id: user.id,
      body: storedBody,
    });
    if (messageError) {
      console.error("Maarifa AI support message create failed", messageError.message);
      return NextResponse.json({ error: "Ombi limefunguliwa lakini ujumbe haukuhifadhiwa. Wasiliana na timu ya MaarifaBooks." }, { status: 500 });
    }

    void supabase.functions.invoke("notify-admin-complaint", { body: { ticket_id: ticket.id } })
      .then(({ error }) => { if (error) console.error("Maarifa AI admin notification failed", error.message); })
      .catch((error) => console.error("Maarifa AI admin notification failed", error));

    return NextResponse.json({ ok: true, kind: "buyer", reference_code: ticket.reference_code, href: "/dashboard/jihudumie" });
  }

  if (profile.role === "seller") {
    const { error } = await supabase.from("support_messages").insert({
      seller_id: user.id,
      sender_id: user.id,
      body: storedBody,
    });
    if (error) {
      console.error("Maarifa AI seller message failed", error.message);
      return NextResponse.json({ error: "Ujumbe haukuweza kuhifadhiwa. Tafadhali jaribu tena." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, kind: "seller", href: "/dashboard/mawasiliano" });
  }

  return NextResponse.json({ error: "Akaunti hii haitumi maombi ya msaada kupitia njia hii." }, { status: 403 });
}
