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

type AuthRouteContext = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, context: AuthRouteContext) {
  const handlers = getHandlers();
  return handlers ? handlers.GET(request, context) : unavailable();
}

export async function POST(request: Request, context: AuthRouteContext) {
  const handlers = getHandlers();
  return handlers ? handlers.POST(request, context) : unavailable();
}

export async function PUT(request: Request, context: AuthRouteContext) {
  const handlers = getHandlers();
  return handlers ? handlers.PUT(request, context) : unavailable();
}

export async function DELETE(request: Request, context: AuthRouteContext) {
  const handlers = getHandlers();
  return handlers ? handlers.DELETE(request, context) : unavailable();
}

export async function PATCH(request: Request, context: AuthRouteContext) {
  const handlers = getHandlers();
  return handlers ? handlers.PATCH(request, context) : unavailable();
}
