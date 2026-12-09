# MaarifaBooks Operations MCP

## Purpose

A separate, read-only Model Context Protocol service for operational visibility across MaarifaBooks. It is not part of the customer-facing Next.js application and must not be able to change Production data or deployments.

## Initial connected systems

- GitHub repository: `baruatata/Maarifa-books` (default branch: `main`)
- Supabase project: `qsbyvztxrlnpujjakrfh` (MaarifaBooks, eu-west-1)
- Vercel project: `maarifabooks` (`prj_3WtkODGAyGom9eVUJQGQ4UFYrC6x`)

## First release: read-only tools

1. `platform_status` — summarize connectivity and service status without exposing credentials.
2. `recent_deployments` — list recent Vercel deployment state, environment, branch, and commit metadata.
3. `repository_activity` — show recent commits and workflow/check status.
4. `database_overview` — return allowlisted table names and aggregate row counts only; never return customer/seller records.
5. `edge_function_inventory` — list deployed function names, status, and version; never return source code or secrets.
6. `system_health_report` — combine the above into a concise Swahili operational report.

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
