# Running Fettl

Fettl uses React and Vite, a NestJS API, and PostgreSQL. Use Node 22.12 or later and pnpm 10. Run commands from the repository root.

## Local development

1. Copy `apps/api/.env.example` to `apps/api/.env`. Set a unique JWT signing secret and a 64-character hexadecimal VPA encryption key. Keep the encryption key stable across restarts. Set `RESEND_API_KEY` and a verified `EMAIL_FROM` for email sign-in, or configure Google OAuth credentials and callback. Image uploads require the S3-compatible bucket settings.
2. Run `docker compose up --build`. The development stack serves the app at `http://localhost:5173` and the API at `http://localhost:3000`. Compose runs versioned migrations before starting the API.
3. For native development, start PostgreSQL with `docker compose up -d postgres`, run `pnpm install --frozen-lockfile`, then `pnpm --filter @fettl/api exec prisma migrate deploy` and `pnpm dev`.

## Existing databases

For an installation originally created with `prisma db push`, back up PostgreSQL and verify that its schema matches the baseline migration before marking `20260812000000_baseline` applied with `prisma migrate resolve --applied 20260812000000_baseline`. Use the API workspace for Prisma commands. On an empty database, run migrate deploy directly. The following migrations reconstruct balances from recorded expenses and confirmed payments and grant access to existing receipt, chat, and avatar files. Schedule the balance migration during a quiet period because it locks ledger writes.

## Verification and release

Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. Run `pnpm --filter @fettl/api test:e2e --runInBand` with an isolated migrated database and the required test environment variables. The integration test creates two temporary accounts and exercises the HTTP ledger.

Serve `apps/web/dist` with SPA fallback to index.html. Set `VITE_API_URL` before building. Run the API with `NODE_ENV=production`, HTTPS frontend and API URLs, and the configured secrets. Use `pnpm --filter @fettl/api start:prod` after migrations and build. WebSocket rooms currently run in one API process. Sign-in delivery, Google redirect URIs, private object storage, and optional push delivery need an acceptance check using the deployment's provider accounts.

## Deploy the API to Oracle

The original Oracle deployment runs PostgreSQL 16 locally on the Ubuntu VM. The checkout is `/opt/fettl`, and systemd starts `fettl-api.service` with the runtime settings in `/etc/fettl/api.env`. The checkout must be on `main`, able to fetch `origin`, and writable by the deployment user. That user needs Node 22.12+, pnpm 10, Git, curl and flock on its SSH command path.

Create `~/.config/fettl/deploy-api.sh` under the Oracle deployment user's home directory with mode `0600`. Set `FETTL_MIGRATION_DATABASE_URL` using the existing database owner `fettl` and its URL-encoded password. The running API keeps using `fettl_app` from `/etc/fettl/api.env`. The deployment user needs permission to restart the specific systemd unit without a prompt. If Node or pnpm are installed under nvm, add their directory to `PATH` here for non-interactive SSH.

```bash
FETTL_HEALTH_URL=http://127.0.0.1:3000/
FETTL_MIGRATION_DATABASE_URL='postgresql://fettl:<url-encoded-password>@127.0.0.1:5432/fettl'

restart_fettl_api() {
  sudo -n systemctl restart fettl-api.service
}
```

For a manual release, run these commands on Oracle after your changes are on GitHub. Use the actual checkout path.

```bash
cd /opt/fettl
git pull --ff-only origin main
bash scripts/deploy-api.sh "$PWD"
```

The script installs dependencies, builds the API, applies Prisma migrations, restarts the service, and checks the JSON status endpoint. If the build or migration fails, it exits before restarting. If the health check fails, inspect the process manager logs and rerun after fixing the cause. Keep a current database backup before the first automated release and follow the baseline instructions above if your database predates Prisma migration history.

### Enable GitHub Actions deployment

1. Set up a dedicated deployment SSH key for the Oracle non-root deploy user. Its public key goes in that user's `~/.ssh/authorized_keys`. The GitHub runner needs to be able to reach the Oracle SSH endpoint.
2. Create a GitHub Actions environment named `production` and restrict deployments to the `main` branch. Add `ORACLE_SSH_KEY` with the private deploy key and `ORACLE_SSH_KNOWN_HOSTS` with the verified SSH host key line for the actual host and port. Verify the key against the VM or a trusted SSH connection.
3. In repository **Settings → Secrets and variables → Actions → Variables**, set `ORACLE_SSH_HOST`, `ORACLE_SSH_USER` and `ORACLE_REPO_DIR` to the VM host, deploy user and absolute checkout path. Set `ORACLE_SSH_PORT` if it differs from 22. Set `ORACLE_API_DEPLOY_ENABLED` to `true` once SSH and the restart function are ready.
4. In **Actions → Backend CI and Oracle deploy**, run the workflow on `main` for the first deploy. Subsequent backend or shared-package changes pushed to `main` deploy automatically after CI passes. The workflow builds and tests the API and applies Prisma migrations to a temporary database before connecting to Oracle.

## Auth environment checks

| Environment | Frontend and API | Google authorized redirect URI | Session cookies |
| --- | --- | --- | --- |
| Local development | `http://localhost:5173` and `http://localhost:3000` | `http://localhost:3000/auth/google/callback` | `HttpOnly`, `SameSite=Lax`; no `Secure` flag |
| HTTPS deployment | Public `FRONTEND_URL` and `API_URL` over HTTPS | Exactly `${API_URL}/auth/google/callback` | `HttpOnly`, `Secure`, `SameSite=None` |

`GOOGLE_CALLBACK_URL`, if set, must equal the public API callback URL. The API now rejects a mismatched callback at startup; the matching URI must also be registered in the Google OAuth client. `FRONTEND_URL` lists allowed frontend origins. Google sign-in returns to the origin that started it. `VITE_API_URL` must point to the same API origin that sets the OAuth state cookie and receives Google's callback. For local development, keep both the browser's API URL and callback on `localhost:3000`. A public HTTPS API accessed from a localhost frontend relies on third-party cookies, which browsers may block. Prefer a local API for local frontend testing and a stable same-site API hostname for the hosted app.

On each deployed environment, verify that `/auth/google` redirects to Google with the expected `redirect_uri`, the callback returns to the initiating frontend, and the browser retains both auth cookies after callback and refresh. Check `Set-Cookie` attributes in browser developer tools; the cookies are `HttpOnly` and cannot be read from JavaScript. Email links must open `/auth/confirm` without creating a session until **Continue to Fettl** is clicked. Existing emailed API links redirect to the same confirmation page without using their tokens.
