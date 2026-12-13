# Local and Vercel deployment

ISAT U BOSES runs as one Express Vercel Function. Static files stay in `public/`; private pages and scripts are included in the function bundle and are served only through the existing server routes.

## 1. Prepare PostgreSQL

Use the PostgreSQL connection URI from Supabase **Dashboard → Connect**. The project URL and Supabase API keys are not database credentials.

- For a new Supabase database, apply `db/supabase_deploy.sql` as the database owner. It creates the schema, grants, indexes, rate-limit and privacy-notice tables. The SQL intentionally stops if BOSES tables already exist; do not run it against an existing installation.
- This checkout does not include a general schema upgrade path for existing BOSES databases. Apply only the specifically documented migration below when applicable; otherwise prepare and review an upgrade migration rather than rerunning the fresh-install SQL.
- For an existing installation that needs inbox access with row-level security enabled, apply `db/migrations/20261213_portal_insight_inbox.sql` as the database owner. It adds policies for the server-only `boses_app` role on inbox tables and grants Portal Insight message operations; browser-facing roles remain denied.

Use `.env` for local settings. `.env.vercel` is a Git-safe sample template containing placeholders, not working credentials. Replace its database placeholder with the Supabase **Transaction Pooler** URI from **Dashboard → Connect**, port `6543`, and username `boses_app.<project-ref>`. Do not use the Session Pooler for Vercel because each warm function instance holds its own session. Keep the Vercel function region near the Supabase database region where possible.

The database role `boses_app` is intentionally least-privileged and created as `NOLOGIN`. In Supabase SQL Editor, run `ALTER ROLE boses_app WITH LOGIN PASSWORD '<random-password>';`, replacing the placeholder with a newly generated password. Use the role password in the app's `DATABASE_URL`; do not use the `postgres` superuser credentials for the app. Copy the Transaction Pooler URI and host from Dashboard → Connect, set its username to `boses_app.<project-ref>`, and retain port `6543`. Transaction mode does not preserve session-level settings, so this mode authenticates directly as the restricted `boses_app` role.

## 2. Configure Supabase Google sign-in

1. In Google Cloud Console, create an OAuth client with application type **Web application**. Add this exact redirect URI to the Google client:
   `https://<project-ref>.supabase.co/auth/v1/callback`
2. In Supabase **Authentication → Providers → Google**, enable Google and enter the Google client ID and client secret. Keep the secret in Supabase; it is not a Vercel or browser variable.
3. Set the Supabase **Site URL** to the production site origin. Add the exact BOSES callback pages to **Authentication → URL Configuration → Redirect URLs**:
   - `https://<production-host>/login`
   - `https://<production-host>/admin/login`
   - Your local callback pages, such as `http://localhost:3000/login` and `http://localhost:3000/admin/login`
   - Any Vercel Preview callback pages you intend to use. Supabase supports wildcard URLs for preview deployments; restrict the pattern to your own Vercel project.

BOSES uses Supabase Auth's PKCE flow. The browser receives only the public anon/publishable key; the server verifies the access token with Supabase Auth, then checks the verified university email, the officer allowlist or student ban status, and finally issues the existing HttpOnly BOSES session cookie. Do not put a service-role key in the application.

## 3. Run locally

Use Node.js 24.x. From the repository root, install dependencies:

```powershell
npm ci
```

Create or update the root `.env` file with the local values for the variables listed below. `app.js` loads this file at startup. `.env` is ignored by Git; never commit it or paste secrets into source files. Set `APP_URL=http://localhost:3000` for local browser callbacks. Set `DATABASE_URL` to the appropriate Supabase PostgreSQL URI and `SUPABASE_DB_CA_CERT_CONTENT` to the full database CA PEM. The local file currently uses `DB_TRANSACTION_POOLER=false` and `DB_POOL_MAX=2`; keep these values with the current non-transaction-pooler URI. For `.env`, the PEM can be stored as one quoted line with newline escapes:

```dotenv
SUPABASE_DB_CA_CERT_CONTENT="-----BEGIN CERTIFICATE-----\n<certificate body>\n-----END CERTIFICATE-----"
```

Replace the placeholder with the actual PEM. The backend requires this environment variable and uses it directly for PostgreSQL TLS verification; it does not read `prod-ca-2021.crt`.

Configure the local callback URLs in Supabase Auth as described above, then start the app:

```powershell
npm start
```

Open `http://localhost:3000`. `npm run dev` starts the same app with Node's watch mode. Startup tests the database connection and exits with an error if required database configuration or connectivity is missing.

## 4. Configure Vercel environment variables

Add these in **Vercel Project → Settings → Environment Variables** for Production and Preview as appropriate:

| Variable | Required value |
| --- | --- |
| `DATABASE_URL` | PostgreSQL URI from Supabase Dashboard → Connect |
| `SUPABASE_URL` | Supabase project URL from **Project Settings → API** |
| `SUPABASE_ANON_KEY` | Supabase anon/public key from **Project Settings → API**; alternatively set `SUPABASE_PUBLISHABLE_KEY` |
| `SUPABASE_DB_CA_CERT_CONTENT` | Full Supabase database CA PEM, including the `BEGIN` and `END` lines. Paste the actual PEM with line breaks; do not use a local file path or a `NEXT_PUBLIC_` name. |
| `JWT_SECRET` | Unique random value with at least 32 characters |
| `HASH_PEPPER` | A different unique random value with at least 32 characters |
| `GAS_API_URL` | Deployed Apps Script web-app `/exec` URL |
| `GAS_API_SECRET` | Random shared secret of at least 32 characters; must match Apps Script Script Property `GAS_API_SECRET` |
| `DB_TRANSACTION_POOLER` | `true` for the Supabase Transaction Pooler URI on port `6543` |
| `DB_POOL_MAX` | `1` per Vercel function instance |

`SUPABASE_DB_CA_CERT_CONTENT` is required by the backend. In the Vercel dashboard, provide the actual CA PEM, either as multiple lines or with literal `\n` escapes; the app normalizes escaped newlines. `.env.vercel` is a sample template only; Vercel does not read that file automatically, and its certificate placeholder must be replaced. Add the actual values in the Vercel dashboard and set `DB_TRANSACTION_POOLER=true` and `DB_POOL_MAX=1`. Vercel automatically provides `VERCEL_URL`, which the app uses to determine the deployment origin; do not set `APP_URL` for Vercel. Keep all database credentials and secrets server-only; do not use `NEXT_PUBLIC_` prefixes. Re-deploy after changing environment variables.

Before deployment, verify that `DATABASE_URL` is a Supabase Transaction Pooler URI on port `6543`, with a `*.pooler.supabase.com` host and a `boses_app.<project-ref>` username. The `.env.vercel` sample placeholders will not connect; replace them with the transaction URI from Supabase Dashboard > Connect and the password configured for the `boses_app` role.

The local `prod-ca-2021.crt` file is ignored by Git and excluded from Vercel uploads. The backend uses only `SUPABASE_DB_CA_CERT_CONTENT`. A CA certificate is a public trust anchor, not a private key.

Never commit `.env` or real credentials, or paste secrets into source files. `.env.vercel` is safe to commit only while it contains sample placeholders; never put working secrets in it.

Vercel supplies deployment hostnames for Preview and Production. The app uses HTTPS cookies and permits same-origin browser requests for the configured URL and the current Vercel deployment hostname.
In production mode, startup validates the GAS configuration and Supabase URL/key without sending email, and fails fast if any are missing or invalid.

## 5. Deploy to Vercel

Connect the repository to Vercel and set the project root to this repository. `vercel.json` selects the Express framework; no frontend build command is required. Add the environment variables above before the first deployment. Vercel Git integration creates Preview deployments for non-production branches and deploys the configured production branch. Alternatively, from the linked project root use `vercel` for a Preview deployment or `vercel --prod` for Production.

Static assets under `public/assets/` are served at their existing `/assets/...` URLs and cached for 10 minutes in the browser and Vercel edge. The public homepage may be cached privately in the browser for 5 minutes; the public tracker page is cached for 5 minutes, the FAQ catalog response for 5 minutes, and public Google sign-in configuration for 10 minutes in the browser and Vercel edge. User-specific API responses and private pages remain `no-store`; inbox, notification, report, and session data are not persisted in browser storage. The signed-in session remains in its secure HttpOnly cookie for up to 8 hours, without storing credentials or tokens in browser JavaScript. API traffic is limited to 300 requests per 15 minutes per client IP, with stricter limits on sensitive operations. `.vercelignore` leaves local setup scripts, tests, docs, Python tooling, the separately deployed Apps Script source, and local environment files out of deployment uploads while keeping them in the repository. Browser-side notification refreshes are throttled, the admin notifications page reuses its initial response for the notification menu, and overlapping dashboard refresh requests are suppressed.

For Vercel Hobby, the inbox polls the active conversation every 20 seconds and the conversation list every 60 seconds instead of continuously polling; hidden tabs pause polling, and returning to a visible tab refreshes immediately. This reduces repeated function and database requests while keeping active inbox updates reasonably fresh. `.vercelignore` also excludes the unused `public/assets/assests/logo/sr_logo.ico` file from deployment uploads.

These measures reduce avoidable work but do not guarantee capacity for arbitrary traffic. Before a major launch, load-test a staging deployment and monitor both Vercel function usage and Supabase database capacity; increase plan or database resources if measured demand approaches either service's limits.

The app uses PostgreSQL-backed rate limiting so Google sign-in and API limits are shared across serverless instances. The rate-limit table stores HMACs of client keys rather than raw IP addresses, and expired rows are cleaned up at most once every five minutes per function instance. The PostgreSQL pool uses Vercel's database-pool lifecycle hook so idle connections can be released before a function instance is suspended. Privacy-notice edits are persisted in PostgreSQL; Vercel's temporary filesystem is not used for writes.

After deployment:

1. Open `/` and confirm styles, scripts, and logos load.
2. Open `/login` and `/admin/login` and complete Google sign-in with verified ISAT U accounts. Officer accounts must also be present in the BOSES officer directory.
3. Use the Email API check described below to verify the Apps Script shared secret without sending email. When deploying `gas_api.gs`, run `authorizeEmailService()` once and approve the MailApp permission first. Send a test email only when explicitly intended.
4. Sign in as a superadmin and verify the privacy notice and officer directory.

## Test email API

The root `app.py` script uses `GAS_API_URL` and `GAS_API_SECRET` from the process environment or project `.env`. Run `python app.py --check` to verify the shared secret without sending email; it also checks quota if the API reports it. A recipient-only command is a dry run; send a real test email only with `python app.py --to <isatu-email> --send`. Recipients are restricted to ISAT U email domains.
