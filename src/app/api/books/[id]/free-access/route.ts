import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { createReaderGrant } from "@/lib/reader-grant";

export async function POST(_request: NextRequest, context: { params: { id: string } }) {
  try {
    const result = await getPool().query(
      "select id from books where id=$1 and status='published' and access_type='free' and full_file_key is not null",
      [context.params.id]
    );
    if (!result.rowCount) return NextResponse.json({ error: "Kitabu hiki hakipatikani kwa usomaji wa bure." }, { status: 404 });
    const grant = await createReaderGrant(context.params.id, "free-reader");
    const response = NextResponse.json({ ok: true });
    response.cookies.set("maarifa_reader_" + context.params.id, grant, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/books/" + context.params.id + "/file",
      maxAge: 60 * 30
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Imeshindikana kufungua kitabu. Jaribu tena." }, { status: 503 });
  }
}
