# MaarifaBooks Operations MCP

A separate Cloudflare Worker exposing a small, read-only MCP interface. It does not run inside the customer-facing Next.js app and has no write operations.

## Current tools

- `platform_status`: checks whether Supabase Auth, Vercel project API, and GitHub repository API are reachable.
- `recent_deployments`: lists up to 10 Vercel deployment metadata records.
- `repository_activity`: lists up to 10 recent GitHub commit summaries.
- `GET /health`: basic liveness check.
- `POST /mcp`: stateless Streamable HTTP MCP endpoint; requires a bearer token.

The first version intentionally does not expose database rows, seller/customer information, coupon codes, book files, source file contents, or provider secrets. Database aggregate counts and Supabase Edge Function inventory are deferred until their exact least-privilege API access is established.

## Required runtime secrets / variables

Set these in the dedicated Worker environment, never in Git:

- Secret `MCP_BEARER_TOKEN`: a long random token used by the MCP client.
- Secret `SUPABASE_ANON_KEY`: Supabase publishable/anon key (read-only health check only).
- Secret `VERCEL_TOKEN`: Vercel token with read-only access to the MaarifaBooks project.
- Secret `GITHUB_TOKEN`: GitHub token with read-only repository metadata/commit access.
- Variable `SUPABASE_URL`: `https://qsbyvztxrlnpujjakrfh.supabase.co`
- Variable `VERCEL_PROJECT_ID`: the MaarifaBooks Vercel project ID.
- Variable `GITHUB_REPO`: `baruatata/Maarifa-books`

Do not use a Supabase service-role key. Do not grant write permissions to Vercel or GitHub tokens.

## Local validation

Requires Node.js 20.9+.

```sh
npm install
npm run typecheck
```

For local Worker emulation and deployment, initialize the Worker with the current Cloudflare `cf` CLI workflow, then bind the variables and secrets above. Do not deploy until the owner explicitly approves the separate MCP Worker deployment.

## Security boundary

- Bearer authentication is required on `/mcp`.
- Only provider GET requests are implemented.
- Requests have an 8-second timeout and bounded result counts.
- Provider failures return status metadata without response bodies or credentials.
- No customer/seller personal data is returned.
- No writes, SQL mutations, email/SMS sending, GitHub commits/PR operations, or Vercel deployment actions are exposed.
- This Worker is separate from MaarifaBooks website Production.
