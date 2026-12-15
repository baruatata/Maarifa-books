import { toNextJsHandler } from "better-auth/next-js";
import { getBetterAuth } from "@/lib/better-auth/server";

export const dynamic = "force-dynamic";

function handlers() {
  return toNextJsHandler(getBetterAuth());
}

export async function GET(request: Request) {
  return handlers().GET(request as never);
}

export async function POST(request: Request) {
  return handlers().POST(request as never);
}
