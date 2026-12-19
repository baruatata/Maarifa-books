import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "maarifabooks",
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    smsConfigured: Boolean(process.env.EHUB_API_KEY)
  });
}
