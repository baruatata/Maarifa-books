import { getNeonAuth } from "@/lib/neon-auth/server";

export const dynamic = "force-dynamic";

function unavailable() {
  return Response.json(
    { error: "Neon Auth is not enabled for this deployment." },
    { status: 503 },
  );
}

function getHandlers() {
  try {
    return getNeonAuth().handler();
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const handlers = getHandlers();
  return handlers ? handlers.GET(request) : unavailable();
}

export async function POST(request: Request) {
  const handlers = getHandlers();
  return handlers ? handlers.POST(request) : unavailable();
}

export async function PUT(request: Request) {
  const handlers = getHandlers();
  return handlers ? handlers.PUT(request) : unavailable();
}

export async function DELETE(request: Request) {
  const handlers = getHandlers();
  return handlers ? handlers.DELETE(request) : unavailable();
}

export async function PATCH(request: Request) {
  const handlers = getHandlers();
  return handlers ? handlers.PATCH(request) : unavailable();
}
