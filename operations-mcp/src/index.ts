import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

interface Env {
  MCP_BEARER_TOKEN: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VERCEL_TOKEN?: string;
  VERCEL_PROJECT_ID?: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
}

const MAX_ITEMS = 10;
const TIMEOUT_MS = 8_000;

async function tokenMatches(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0 && provided.length > 0 && expected.length > 0;
}

async function getJson(url: string, headers: Record<string, string> = {}) {
  const response = await fetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    return { ok: false, status: response.status };
  }
  return { ok: true, status: response.status, data: await response.json() as Record<string, unknown> };
}

function resultText(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}

function createServer(env: Env) {
  const server = new McpServer({ name: "maarifabooks-operations", version: "0.1.0" });

  server.registerTool(
    "platform_status",
    {
      description: "Check read-only connectivity to MaarifaBooks Supabase, Vercel and GitHub integrations. Returns status only, never credentials or customer records.",
    },
    async () => {
      const checks = await Promise.all([
        env.SUPABASE_URL && env.SUPABASE_ANON_KEY
          ? getJson(`${env.SUPABASE_URL.replace(/\/$/, "")}/auth/v1/health`, { apikey: env.SUPABASE_ANON_KEY })
              .then((r) => ({ service: "supabase", configured: true, reachable: r.ok, http_status: r.status }))
              .catch(() => ({ service: "supabase", configured: true, reachable: false }))
          : Promise.resolve({ service: "supabase", configured: false, reachable: false }),
        env.VERCEL_TOKEN && env.VERCEL_PROJECT_ID
          ? getJson(`https://api.vercel.com/v9/projects/${encodeURIComponent(env.VERCEL_PROJECT_ID)}`, { Authorization: `Bearer ${env.VERCEL_TOKEN}` })
              .then((r) => ({ service: "vercel", configured: true, reachable: r.ok, http_status: r.status }))
              .catch(() => ({ service: "vercel", configured: true, reachable: false }))
          : Promise.resolve({ service: "vercel", configured: false, reachable: false }),
        env.GITHUB_TOKEN && env.GITHUB_REPO
          ? getJson(`https://api.github.com/repos/${env.GITHUB_REPO}`, { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" })
              .then((r) => ({ service: "github", configured: true, reachable: r.ok, http_status: r.status }))
              .catch(() => ({ service: "github", configured: true, reachable: false }))
          : Promise.resolve({ service: "github", configured: false, reachable: false }),
      ]);
      return resultText({ checked_at: new Date().toISOString(), checks });
    },
  );

  server.registerTool(
    "recent_deployments",
    {
      description: "List up to 10 recent Vercel deployments for the configured MaarifaBooks project. Read-only; returns deployment metadata only.",
      inputSchema: { limit: z.number().int().min(1).max(MAX_ITEMS).optional() },
    },
    async ({ limit }) => {
      if (!env.VERCEL_TOKEN || !env.VERCEL_PROJECT_ID) {
        return resultText({ configured: false, message: "Vercel credentials are not configured." });
      }
      try {
        const url = new URL("https://api.vercel.com/v6/deployments");
        url.searchParams.set("projectId", env.VERCEL_PROJECT_ID);
        url.searchParams.set("limit", String(limit ?? 5));
        const response = await getJson(url.toString(), { Authorization: `Bearer ${env.VERCEL_TOKEN}` });
        if (!response.ok) return resultText({ configured: true, reachable: false, http_status: response.status });
        const deployments = Array.isArray(response.data?.deployments) ? response.data.deployments : [];
        return resultText({
          configured: true,
          deployments: deployments.slice(0, limit ?? 5).map((item: any) => ({
            uid: item.uid,
            state: item.state,
            target: item.target ?? null,
            url: item.url ?? null,
            created: item.created ?? null,
            meta: {
              githubCommitRef: item.meta?.githubCommitRef ?? null,
              githubCommitMessage: item.meta?.githubCommitMessage ?? null,
            },
          })),
        });
      } catch {
        return resultText({ configured: true, reachable: false, message: "Vercel request failed or timed out." });
      }
    },
  );

  server.registerTool(
    "repository_activity",
    {
      description: "List recent commit metadata for the configured MaarifaBooks GitHub repository. Read-only; no source file contents or personal data.",
      inputSchema: { limit: z.number().int().min(1).max(MAX_ITEMS).optional() },
    },
    async ({ limit }) => {
      if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
        return resultText({ configured: false, message: "GitHub credentials are not configured." });
      }
      try {
        const response = await getJson(
          `https://api.github.com/repos/${env.GITHUB_REPO}/commits?per_page=${limit ?? 5}`,
          { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
        );
        if (!response.ok) return resultText({ configured: true, reachable: false, http_status: response.status });
        const commits = Array.isArray(response.data) ? response.data : [];
        return resultText({
          configured: true,
          commits: commits.slice(0, limit ?? 5).map((item: any) => ({
            sha: item.sha,
            message: item.commit?.message?.split("\n")[0] ?? null,
            date: item.commit?.author?.date ?? null,
            url: item.html_url ?? null,
          })),
        });
      } catch {
        return resultText({ configured: true, reachable: false, message: "GitHub request failed or timed out." });
      }
    },
  );

  return server;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({ ok: true, service: "maarifabooks-operations-mcp" });
    }
    if (url.pathname !== "/mcp") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });

    const auth = request.headers.get("Authorization") ?? "";
    const match = /^Bearer\s+(.+)$/i.exec(auth);
    if (!match || !env.MCP_BEARER_TOKEN || !(await tokenMatches(match[1], env.MCP_BEARER_TOKEN))) {
      return new Response("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
    }

    const handler = createMcpHandler(() => createServer(env), {
      route: "/mcp",
      corsOptions: false,
      legacy: "reject",
      responseMode: "json",
    });
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
