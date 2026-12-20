# MoneyFlow deployment

This setup uses:

- **Cloudflare Workers (static assets)** for the Angular frontend: Worker `money-flow`, deployed by Workers Builds on every push to `main`
- **Render** for the Spring Boot API: `https://money-flow-api-1.onrender.com`
- **PostgreSQL** for the API's database (connection settings live only in the API host's environment variables)

The browser only talks to the Cloudflare domain. `worker/index.js` forwards every `/api/*` request to the API, so:

- the Angular bundle calls `/api` (see `src/environments/environment.production.ts`)
- the API needs **no CORS entry** for the Cloudflare domain, because the browser never makes a cross-origin call
- the API address can be changed without rebuilding Angular

## 1. Frontend: Cloudflare Workers

`wrangler.jsonc` holds the whole configuration:

| Setting | Value |
| --- | --- |
| Worker entry | `worker/index.js` |
| Static assets | `dist/money-flow/browser` (Angular build output) |
| Unknown routes | `single-page-application`: Angular routes survive a refresh |
| Worker runs first for | `/api/*` only; everything else is served straight from the assets |
| `BACKEND_URL` | `https://money-flow-api-1.onrender.com` (no `/api`, no trailing slash) |

In the Cloudflare dashboard, open **Workers & Pages → money-flow → Settings → Build** and check:

| Setting | Value |
| --- | --- |
| Git repository | `nikia1382/money-flow`, branch `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

If you move the API, change `BACKEND_URL` in `wrangler.jsonc` (or override it under **Settings → Variables and Secrets**) and redeploy.

Security headers come from `public/_headers`.

## 2. API: Render

The API is a Spring Boot service on Render's free plan. It needs these environment variables:

| Name | Value |
| --- | --- |
| `DB_URL` | `jdbc:postgresql://HOST/DATABASE?sslmode=require` |
| `DB_USERNAME` | database user |
| `DB_PASSWORD` | database password |
| `JWT_SECRET` | random Base64 value (32 bytes) |
| `JWT_ISSUER` | `moneyflow-api` |
| `JPA_DDL_AUTO` | `update` |
| `JPA_SHOW_SQL` | `false` |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200` (local development only; production goes through the Worker) |

Generate a JWT secret in PowerShell:

```powershell
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
```

Health check: `https://money-flow-api-1.onrender.com/api/health` should return `{"status":"ok"}`.

Never commit database credentials or JWT secrets.

## 3. Verify the live application

1. Open `https://money-flow.<your-subdomain>.workers.dev/api/health`. You should get `{"status":"ok"}`, which proves the Worker reaches the API.
2. Open the site, register a test user and sign in.
3. Create an account, an income and an expense transaction, a budget and a goal.
4. Refresh on a nested route such as `/transactions`.
5. Sign out and sign in again.
6. Check the browser console and the Render logs for errors.

## 4. Free-tier behaviour

- Cloudflare Workers do not sleep.
- Render's free plan sleeps after about 15 minutes without traffic. The first request after that can take about a minute while the API wakes up.
- Don't keep financial data that matters only in a free demo environment.

## 5. Automatic updates

- Pushes to `main` here run GitHub Actions (`Frontend CI`) and redeploy the Worker through Workers Builds.
- The API redeploys from its own repository on Render.
