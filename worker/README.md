# JournalGrid Remote MCP Worker

Stateless Cloudflare Worker serving:
- **Streamable HTTP MCP (`POST /mcp`)** — `get_guide`, `get_preset`, `validate_and_preview`, `get_config`
- **Config REST API (`GET /api/configs/:id`, `POST /api/configs`)** — used by the GitHub Pages workbench for `?id=<shortId>` loading and `Share ID`

## $0 Free-Tier Safety
- Keep your account on **Workers Free** (do not upgrade to Workers Paid). Cloudflare hard-caps free daily limits (100k Worker req/day, 100k KV reads/day, 1k KV writes/day, 1 GB KV storage) instead of billing.
- Configs are capped at 128 KB and expire automatically after 30 days (`expirationTtl`).

## Local Dev
```bash
npm --prefix worker install
npm --prefix worker run dev
```
Runs at `http://127.0.0.1:8787` with local simulated KV (no Cloudflare account required).

## Deploy to Cloudflare (First Time)
1. Log in to your free Cloudflare account:
   ```bash
   npx --prefix worker wrangler login
   ```
2. Create the KV namespace:
   ```bash
   npx --prefix worker wrangler kv namespace create CONFIGS
   ```
3. Paste the printed `id` into `worker/wrangler.toml` under `[[kv_namespaces]]`.
4. Deploy:
   ```bash
   npm --prefix worker run deploy
   ```
5. Copy your `https://journal-grid-mcp.<subdomain>.workers.dev` URL:
   - Use `https://journal-grid-mcp.<subdomain>.workers.dev/mcp` as the Custom Remote MCP Connector URL in Claude.ai or ChatGPT.
   - Set `VITE_MCP_API_URL=https://journal-grid-mcp.<subdomain>.workers.dev` when building the GitHub Pages workbench (or in `.github/workflows/ci-deploy.yml`).
