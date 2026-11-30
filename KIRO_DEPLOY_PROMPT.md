# Kiro deployment prompt for MasterTyping

Push the project to GitHub first. Then edit the **SETTINGS** block below if you need to, and paste everything from the line `--- COPY FROM HERE ---` into Kiro.

--- COPY FROM HERE ---

You are deploying **MasterTyping**, a full-stack typing platform that is already pushed to GitHub. You have the **GitHub, Supabase, Render and Vercel MCP servers** connected. Use them to deploy it to production:

- **Database:** Supabase Postgres
- **API:** Render web service (Node, Express + Socket.IO)
- **Frontend:** Vercel (Vite + React)

Work step by step. Verify each step before moving to the next, and give me a short status line after each step.

## SETTINGS (use these values)

- GitHub repository: `mastertyping` in my account. Find the exact `owner/repo` with the GitHub MCP. If more than one repository matches, ask me which one.
- Branch to deploy: the repository's default branch (normally `main`).
- Region: **Singapore**. That means Supabase `ap-southeast-1` and Render `singapore`. Our users are in India. Render has no India region, so Singapore is the closest. Keep Supabase in Singapore too, **not** Mumbai (`ap-south-1`): the API makes several database calls per request, so the API and database must be in the same region.
- Names: Supabase project `mastertyping`, Render service `mastertyping-api`, Vercel project `mastertyping`.
- Plans: **free tier everywhere.**

## HARD RULES

1. **Never put secrets in the repository, in chat, in commit messages or in logs.** Secrets are the database password, the full `DATABASE_URL`, `JWT_SECRET` and any tokens. Set them only as environment variables on Render. When you report on them, give the variable *names*, never the values.
2. **Ask me before anything that costs money**, including a paid plan, a paid Supabase organisation or add-ons. If a free option isn't available through the MCP, stop and ask.
3. **Do not change application code.** The only repository edits allowed are the two SEO files in step 7. If a build or deploy fails because of the code, show me the error and your proposed fix, and wait for my approval.
4. **Do not create database tables by hand.** The API creates them itself at startup (Drizzle migrations in `server/drizzle/`). Tables made by hand will make those migrations fail.
5. If an MCP tool can't do something (for example, set a field that isn't in its tool schema), say so plainly. Then either use the documented fallback below or give me the exact manual steps. Never guess.

## PROJECT FACTS (read these, don't rediscover them)

```
mastertyping/
├── shared/   pure TypeScript logic imported by BOTH client and server (via ../shared) — must be in the build context
├── server/   Express 5 API + Socket.IO → Render
│   ├── package.json        scripts: build = esbuild bundle → dist/index.js, start = node dist/index.js
│   ├── package-lock.json   (use npm ci)
│   └── drizzle/            SQL migrations, applied automatically on boot
├── client/   Vite + React SPA → Vercel (client/vercel.json already configures framework, build, output, SPA rewrites)
└── render.yaml             Render blueprint (reference for settings below)
```

**Server environment variables** (`server/src/env.ts`):

| Variable | Value / behaviour |
|---|---|
| `PORT` | Render injects this automatically. Don't set it. |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22.12.0` |
| `DATABASE_URL` | Supabase **Session pooler** connection string (see step 2) |
| `DATABASE_SSL` | `no-verify`. This is required for Supabase's pooler certificate. |
| `JWT_SECRET` | 96 random hex characters. In production the server **refuses to start** if this is missing or shorter than 24 characters. |
| `CLIENT_ORIGIN` | Comma-separated list of allowed frontend origins. A `*` matches one subdomain segment, e.g. `https://mastertyping-*.vercel.app`. |

**Other server behaviour:**
- Migrations are found in `./drizzle` or `./server/drizzle`, relative to the working directory.
- On a successful boot, the logs show `[db] connected to Postgres at …` and `[api] MasterTyping API listening …`.
- The health check is `GET /api/health`. It returns `{"status":"ok","db":"postgres",...}`.
- `GET /api/leaderboard/summary` reads from the database, so it makes a good database smoke test.

**Client environment variables.** Vite bakes these in **at build time**, so you must redeploy after changing them:

| Variable | Value |
|---|---|
| `VITE_API_URL` | The Render service URL with **no trailing slash**, e.g. `https://mastertyping-api.onrender.com` |
| `VITE_SITE_URL` | The production Vercel URL, e.g. `https://mastertyping.vercel.app` |

## STEPS

### Step 1: Check the GitHub repository (GitHub MCP)

1. Find the repository and its default branch.
2. Confirm these files exist on that branch:
   - `render.yaml`
   - `client/vercel.json`
   - `client/package-lock.json`
   - `server/package-lock.json`
   - `server/drizzle/meta/_journal.json`
   - `shared/src/index.ts`
3. Confirm that **no** `.env` file and no `server/.data/` folder were committed. If either was, stop and tell me.
4. Note whether the repository is private. Render and Vercel need access to it through their GitHub apps.

### Step 2: Create the database (Supabase MCP)

1. List my organisations. If there is more than one, ask me which one to use.
2. Create the project `mastertyping` in the chosen region. Follow the MCP's cost-confirmation flow, and stop if it isn't $0.
3. Wait until the project status is healthy.
4. Build the **Session pooler** connection string (port **5432**):
   `postgresql://postgres.<project-ref>:<DB_PASSWORD>@<pooler-host>:5432/postgres`
   - Use the exact pooler host Supabase reports for this project, e.g. `aws-0-ap-southeast-1.pooler.supabase.com` (it may start with `aws-1-`).
   - **Do not** use the direct host `db.<ref>.supabase.co`. It is IPv6-only, and Render can't reach it.
   - URL-encode any special characters in the password.
5. If the MCP doesn't let you set or read the database password, **stop and ask me**. I'll reset it under Supabase Dashboard → Project Settings → Database → *Reset database password* and give it to you privately. Use it only in Render's environment variables.
6. Don't create any tables (hard rule 4).

### Step 3: Create the API service (Render MCP)

1. Select my Render workspace. If there is more than one, ask me which one.
2. Generate the JWT secret locally and keep it out of chat:
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
3. Create a **web service** with these settings:
   - Name: `mastertyping-api`
   - Runtime: Node
   - Repository and branch: from step 1
   - Region: from SETTINGS
   - Plan: free. If the MCP doesn't allow free, ask me (hard rule 2).
   - Auto-deploy: on
4. Set the root directory and commands:
   - If the tool supports a root directory: set it to `server`, build command `npm ci --include=dev && npm run build`, start command `npm start`.
   - If it **doesn't**, leave the root directory empty and use build command `cd server && npm ci --include=dev && npm run build` and start command `cd server && npm start`.
   - `--include=dev` is required either way, because the build needs esbuild while `NODE_ENV=production`.
5. If the tool supports it, set the health check path to `/api/health`.
6. Set these environment variables: `NODE_ENV=production`, `NODE_VERSION=22.12.0`, `DATABASE_URL`, `DATABASE_SSL=no-verify`, `JWT_SECRET`.
7. Set `CLIENT_ORIGIN=https://mastertyping-*.vercel.app` for now. You'll set the real value in step 5.
8. Wait for the deploy to finish, then read the logs. You must see the `[db] connected to Postgres` and `listening` lines.
9. Check that `GET https://<service>.onrender.com/api/health` returns `"db":"postgres"`.
10. Check that `GET /api/leaderboard/summary` returns JSON with `players`, `tests` and `charsTyped`.
11. If the build or boot fails, read the logs, find the cause, and report it. Common causes:
    - Wrong pooler string or password, or SSL: check `DATABASE_SSL=no-verify`.
    - Missing `--include=dev`.
    - Missing `JWT_SECRET`.

### Step 4: Lock down Supabase's public Data API (Supabase MCP)

The tables live in the `public` schema. Supabase's auto-generated REST API would expose them, including `users.password_hash`, to anyone with the anon key. The API connects as the table owner, so it isn't affected by row-level security (RLS).

1. **After** step 3 has created the tables, run this SQL:

   ```sql
   alter table public.users             enable row level security;
   alter table public.test_results      enable row level security;
   alter table public.game_scores       enable row level security;
   alter table public.user_achievements enable row level security;
   revoke all on all tables in schema public from anon, authenticated;
   alter default privileges in schema public revoke all on tables from anon, authenticated;
   ```

2. Run the Supabase **security advisors** and report anything they flag.
3. Re-check `GET /api/leaderboard/summary` on Render to confirm the API still reads the database.

### Step 5: Deploy the frontend (Vercel MCP)

1. Create or import the project `mastertyping` from the same repository and branch, with these settings:
   - **Root Directory: `client`**
   - Framework: Vite
   - Install command: `npm install`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Node.js version: 22.x
   - **"Include files outside the root directory in the Build Step": ENABLED.** The client imports `../shared`, and without this setting the build fails with module-not-found errors.
2. Set these environment variables for Production **and** Preview:
   - `VITE_API_URL=https://<render-service>.onrender.com` (no trailing slash)
   - `VITE_SITE_URL=https://<the production .vercel.app domain>`. If you only learn the domain after the first deploy, set it then and redeploy.
3. Deploy to production and wait until the deployment is READY. If it fails, read the build logs and report.
4. If the Vercel MCP can't create projects or set environment variables, **stop and give me the exact dashboard steps** using the values above. Don't fall back to the CLI without asking me.

### Step 6: Connect frontend and API (Render MCP)

1. Update Render's `CLIENT_ORIGIN` to `https://<production-vercel-domain>,https://mastertyping-*.vercel.app`. The first entry is the real production domain from step 5; the second allows preview deployments.
2. Redeploy the service if updating the variable didn't trigger a deploy, and wait until it's live.
3. Check CORS with:
   `curl -s -D - -o /dev/null -H "Origin: https://<production-vercel-domain>" https://<render-service>.onrender.com/api/health`
   The response must contain `access-control-allow-origin: https://<production-vercel-domain>`.
4. Check that the realtime endpoint answers:
   `curl -s "https://<render-service>.onrender.com/socket.io/?EIO=4&transport=polling"`
   It should return a body starting with `0{"sid":`.

### Step 7: SEO domain update (GitHub MCP, the only allowed code change)

1. In `client/public/robots.txt` and `client/public/sitemap.xml`, replace every `https://mastertyping.vercel.app` with the real production URL. If they're already the same, skip this step.
2. Commit straight to the default branch with the message `chore: set production domain for robots and sitemap`.
3. Vercel and Render redeploy automatically. Confirm that the new Vercel deployment is READY.

### Step 8: End-to-end smoke test

1. Open the production site.
   - `/`, `/test`, `/learn`, `/games`, `/leaderboard` and `/race` must load without errors.
   - Refreshing `/leaderboard` directly must not return 404. This checks the SPA rewrites.
2. Through the API (the same calls the site makes), using a throwaway account with a random username like `deploycheck_<random>`, a `@example.com` email and a random password:
   1. `POST /api/auth/register`: expect `201` and a token.
   2. `POST /api/progress/results` with the token and this body:
      `{"mode":"time","modeValue":30,"wpm":60,"rawWpm":62,"accuracy":97,"consistency":80,"correctChars":150,"incorrectChars":4,"extraChars":0,"missedChars":0,"durationSec":30,"punctuation":false,"numbers":false}`
      Expect `201` and `xpGained > 0`.
   3. `GET /api/leaderboard/speed?mode=time&value=30&period=all`: the throwaway user should appear.
   4. **Clean up:** `DELETE /api/users/me` with body `{"password":"<the random password>"}`. Expect `{"ok":true}`.
   5. Check that the user no longer appears on the leaderboard.

## FINAL REPORT (send this when done)

- **Live URLs:** frontend, API, health check.
- **Supabase:** project name, ref and region; RLS enabled on the 4 tables; advisor results.
- **Render:** service name, region, plan, root directory or `cd server` approach, and environment variable **names** that are set.
- **Vercel:** project name, root directory, "include files outside root" setting, and environment variables that are set.
- **Smoke-test results:** a pass/fail line for each check in steps 3 to 8.
- **Anything you couldn't do through the MCPs**, with the exact manual steps for me.
- **Reminders:**
  - Render's free plan sleeps after 15 idle minutes, so the first request after that takes about 30 seconds.
  - Supabase free projects pause after about a week of inactivity.
  - Any table added by a future migration needs the RLS statement from step 4.
