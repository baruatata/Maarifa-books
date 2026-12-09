# MaarifaBooks Operations MCP

## Purpose

A separate, read-only Model Context Protocol service for operational visibility across MaarifaBooks. It is not part of the customer-facing Next.js application and must not be able to change Production data or deployments.

## Initial connected systems

- GitHub repository: `baruatata/Maarifa-books` (default branch: `main`)
- Supabase project: `qsbyvztxrlnpujjakrfh` (MaarifaBooks, eu-west-1)
- Vercel project: `maarifabooks` (`prj_3WtkODGAyGom9eVUJQGQ4UFYrC6x`)

## First release: read-only tools

Implemented in `operations-mcp/` (initial scaffold):

1. `platform_status` — read-only reachability checks for Supabase Auth, the configured Vercel project, and the configured GitHub repository.
2. `recent_deployments` — list up to 10 Vercel deployment metadata records.
3. `repository_activity` — list up to 10 recent GitHub commit summaries.
4. `GET /health` — Worker liveness endpoint.
5. `POST /mcp` — stateless MCP endpoint protected by a bearer token.

Deferred until least-privilege API access is verified: `database_overview`, `edge_function_inventory`, and a combined Swahili health report. The initial Worker does not return database rows, seller/customer data, source file contents, or secrets.

The scaffold has been committed to the feature branch only. It has not been deployed or tested against live MCP clients yet. Provider credentials still need to be configured as Worker secrets/variables.

## Security requirements

- MCP endpoint requires bearer-token authentication.
- All tool handlers are read-only. No SQL mutation, Supabase writes, email/SMS sending, GitHub commits, PR merges, Vercel deploy/promote/rollback, or account changes.
- Credentials are environment secrets only; never commit them or return them from tools.
- Use least-privilege credentials wherever supported. If a provider only offers a broad credential, keep it server-side, expose only strict allowlisted GET operations, and return aggregate/non-sensitive fields only.
- Apply request timeouts, input validation, bounded result sizes, and audit logs that do not include tokens or personal data.
- Customer/seller personal information, book file contents, coupon codes, phone numbers, and email addresses are out of scope.
- No automatic Production deployment. Any future write-capable feature requires a separate design and explicit user approval.

## Deployment boundary

The MCP service will be deployed separately from the MaarifaBooks website (for example, as a dedicated Cloudflare Worker). It must not modify the Vercel Production project or Supabase schema. Preview/testing and Production promotion are separate decisions.

## Acceptance checks

- Unauthenticated requests are rejected.
- Every tool is read-only and returns only allowlisted fields.
- A failed provider connection is reported clearly without leaking credentials.
- Database overview returns aggregate counts only.
- No Production deployment or database mutation occurs during setup.
