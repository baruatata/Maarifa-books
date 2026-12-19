import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

const schema = z.object({
  title: z.string().trim().min(2).max(180),
  authorName: z.string().trim().min(2).max(120),
  description: z.string().trim().max(5000).default(""),
  category: z.string().trim().min(2).max(60),
  language: z.enum(["sw","en"]).default("sw"),
  accessType: z.enum(["free","paid"]),
  priceTzs: z.number().int().min(0).max(100000000).default(0)
});

export async function POST(request: NextRequest) {
  const session = await readSession();
  if (!session || session.role !== "seller") return NextResponse.json({ error: "Ingia kama muuzaji." }, { status: 401 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Taarifa za kitabu si sahihi." }, { status: 400 });
    const pool = getPool();
    const seller = await pool.query("select seller_status from accounts where id=$1 and role='seller'",[session.id]);
    if (seller.rows[0]?.seller_status !== "approved") return NextResponse.json({ error: "Akaunti yako inahitaji kuidhinishwa kabla ya kuongeza vitabu." }, { status: 403 });
    const data = parsed.data;
    const result = await pool.query(
      `insert into books(seller_id,title,author_name,description,category,language,access_type,price_tzs,status)
       values($1,$2,$3,$4,$5,$6,$7,$8,'draft') returning id,title,status`,
      [session.id,data.title,data.authorName,data.description,data.category,data.language,data.accessType,data.priceTzs]
    );
    return NextResponse.json({ ok: true, book: result.rows[0], message: "Taarifa za kitabu zimehifadhiwa. Ongeza faili la kitabu katika hatua inayofuata." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Imeshindikana kuhifadhi kitabu." }, { status: 503 });
  }
}
