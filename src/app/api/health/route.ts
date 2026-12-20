import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database = "not_configured";

  if (process.env.DATABASE_URL) {
    try {
      await getPool().query("select 1");
      database = "connected";
    } catch {
      database = "unavailable";
    }
  }

  const sms =
    process.env.EHUB_API_KEY &&
    process.env.EHUB_API_SECRET &&
    process.env.EHUB_SENDER_ID
      ? "credentials_present"
      : "not_configured";

  const privateStorage =
    process.env.S3_ENDPOINT &&
    process.env.S3_REGION &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY &&
    process.env.S3_BUCKET_NAME
      ? "credentials_present"
      : "not_configured";

  const ready = database === "connected";

  return NextResponse.json(
    {
      ok: ready,
      service: "maarifabooks",
      status: ready ? "ready_for_database_operations" : "setup_required",
      services: { database, sms, privateStorage }
    },
    { status: ready ? 200 : 503 }
  );
}
