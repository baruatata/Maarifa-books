import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2, idleTimeoutMillis: 10000 });

export default {
  async fetch(request) {
    if (request.method !== "GET") {
      return new Response("Method not allowed", { status: 405 });
    }
    try {
      const result = await pool.query(
        'select id, "publicKey", alg from better_auth.jwks where "expiresAt" is null or "expiresAt" > now() order by "createdAt" desc'
      );
      const keys = result.rows.map((row) => {
        const publicKey = JSON.parse(String(row.publicKey));
        if (!publicKey || typeof publicKey !== "object" || typeof publicKey.kty !== "string") {
          throw new Error("Invalid public signing key");
        }
        return { ...publicKey, alg: String(row.alg), kid: String(row.id) };
      });
      if (!keys.length) throw new Error("No active signing keys");
      return Response.json({ keys }, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Cache-Control": "public, max-age=300, stale-while-revalidate=60",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return Response.json({ error: "JWKS unavailable" }, {
        status: 503,
        headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
      });
    }
  },
};
