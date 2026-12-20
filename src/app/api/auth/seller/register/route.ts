import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { getPool } from "@/lib/db";\nimport { normalizeTanzanianPhone } from "@/lib/phone";

const schema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().regex(/^\+?[0-9]{9,15}$/),
  password: z.string().min(12).max(128)
});

export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Jaza taarifa sahihi. Nenosiri liwe na angalau herufi 12." }, { status: 400 });
    const { fullName, password } = parsed.data;\n    const phone = normalizeTanzanianPhone(parsed.data.phone);\n    if (!phone) return NextResponse.json({ error: "Weka namba ya Tanzania kwa mfano 0712345678 au +255712345678." }, { status: 400 });
    const email = parsed.data.email.toLowerCase();
    const passwordHash = await hash(password, 12);
    const result = await getPool().query(
      `insert into accounts(role,full_name,email,phone,password_hash,seller_status)
       values('seller',$1,$2,$3,$4,'pending')
       returning id`,
      [fullName, email, phone, passwordHash]
    );
    return NextResponse.json({ ok: true, message: "Ombi lako limepokelewa. Subiri idhini ya msimamizi.", applicationId: result.rows[0].id }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return NextResponse.json({ error: "Barua pepe au namba ya simu tayari imesajiliwa." }, { status: 409 });
    }
    return NextResponse.json({ error: "Usajili haujakamilika. Jaribu tena baadaye." }, { status: 503 });
  }
}
