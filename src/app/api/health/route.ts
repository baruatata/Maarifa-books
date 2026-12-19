import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database = "not_configured";

  if (process.env.DATABASE_URL) {
    try {
      await getPool().query({ text: "select 1", query_timeout: 3000 });
      database = "connected";
    } catch {
      database = "unavailable";
    }
  }

  const sms =
    process.env.EHUB_API_URL &&
    process.env.EHUB_API_KEY &&
    process.env.EHUB_SENDER_ID
      ? "credentials_present"
      : "not_configured";

  const storage =
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET_NAME
      ? "credentials_present"
      : "not_configured";

  const ready = database === "connected";

  return NextResponse.json(
    {
      ok: ready,
      service: "maarifabooks",
      status: ready ? "ready_for_database_operations" : "setup_required",
      services: { database, sms, privateStorage: storage }
    },
    { status: ready ? 200 : 503 }
  );
}
