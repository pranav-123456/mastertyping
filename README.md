# ⌨️ MasterTyping

**Type faster. Play harder. Climb the ranks.**

MasterTyping is a full-stack typing platform: a typing speed test, a touch-typing course, five arcade typing games, real-time multiplayer races, XP and levels, skill ranks, 45+ achievements, global leaderboards, and accounts that save your progress.

| | |
|---|---|
| **Frontend** | React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Zustand · Socket.IO client → **Vercel** |
| **Backend** | Node 20+ · Express 5 · Socket.IO · Drizzle ORM · Zod · JWT · bcrypt → **Render** |
| **Database** | PostgreSQL → **Neon** or **Supabase** (embedded PGlite for zero-setup local dev) |

---

## ✨ Features

### Practice
- **Typing test**: time (15/30/60/120s), word count (10/25/50/100), quotes (short/medium/long) or your own custom text. Optional punctuation and numbers.
- Live WPM and accuracy, a smooth caret, and a 3-line scrolling view. Shortcuts: `Tab` to restart, `Ctrl+⌫` to delete a word.
- **Results**: WPM, raw WPM, accuracy, consistency, a correct/incorrect/extra/missed breakdown, and a per-second chart (WPM, raw, errors) with hover tooltips.
- **Daily challenge**: the same 40-word passage for everyone each day, with its own leaderboard and bonus XP.

### Learn
- **A 32-lesson touch-typing course** in 7 sections: Home Row → Top Row → Bottom Row → Capitals & Shift → Numbers → Symbols → Speed Building.
- An on-screen keyboard colour-coded by finger, with live "next key" and "which finger" hints.
- Lessons stop on errors, so every mistake must be fixed before you move on. This builds accuracy.
- **1–3 stars** per lesson, based on accuracy and target speed.

### Play (arcade)
| Game | Idea |
|---|---|
| 🏎️ **Nitro Race** | Your car moves as you type. Race three AI cars, and chain clean keystrokes to trigger nitro flames. |
| 🌧️ **Word Rain** | Type falling words before they land. Levels get faster; golden words give *freeze* and *bomb* power-ups. |
| 🚀 **Space Blaster** | Asteroids with words close in on your ship. Each keystroke fires a laser, and every 5th wave has a boss. |
| 🎈 **Balloon Pop** | A 60-second round of popping balloons, with combos. Easy mode uses single letters, which suits kids and beginners. |
| 💣 **Bomb Defuse** | Type each disarm code before the timer runs out. Every mistake costs time. |
| 🌐 **Live Race** | Real-time multiplayer: quick-match with players worldwide, or create a private room with a 5-letter code. Bots fill empty seats. |

All games have 4 difficulty levels, high scores, per-game leaderboards and XP.

### Progress & competition
- **XP and levels**, with titles from *Rookie* to *Mythic Typist*.
- **Skill ranks**: Bronze → Silver → Gold → Platinum → Diamond → Master → Grandmaster → Legend, each with divisions III/II/I. Your rating is the average WPM of your last 10 tests, and you get a rank after 3 placement tests.
- **45+ achievements** across 8 categories (speed, accuracy, streaks, lessons, arcade, rank, and some secret ones), with progress bars.
- **Daily streaks** and a GitHub-style activity calendar.
- A **per-key accuracy heatmap** with a "Practice weak keys" button that builds a custom drill from your worst letters.
- **Leaderboards**: speed (today / week / month / all-time), skill rating, XP, per-game, and daily challenge.

### Accounts
- Sign up and sign in with email or username and a password (bcrypt hashes, 30-day JWT).
- **Guest mode**: everything works without an account and progress is saved in the browser. When you sign up, that progress (results, lessons, scores, achievements) moves to your account.
- If the server can't be reached, results are queued offline and synced later.
- Profile editing (avatar, colour, bio), password change, and account deletion.

### Polish
- 7 themes: Midnight, Daylight, Ocean, Matrix, Sakura, Sunset, Mono.
- 4 keyboard sound packs, synthesised with the Web Audio API so there are no audio files.
- Works on mobile soft keyboards. Respects `prefers-reduced-motion`.
- SEO: per-page titles and descriptions, Open Graph tags, JSON-LD, `sitemap.xml`, `robots.txt`, and a web manifest.
- Anti-cheat: the server re-checks every result (WPM must match typed characters, durations must match the mode, speed must be humanly possible) and rate-limits submissions. Race progress is checked for plausibility on the server.

---

## 🗂️ Project structure

```
mastertyping/
├── shared/                 # Pure TS game logic used by BOTH client and server
│   └── src/                #   achievements, ranks, levels/XP, lessons, progression engine, quotes
├── server/                 # Express 5 API + Socket.IO race server → Render
│   ├── src/
│   │   ├── db/             #   Drizzle schema + connection (Postgres or PGlite)
│   │   ├── routes/         #   auth, users, progress, leaderboard
│   │   ├── services/       #   progression (transactional), user serialisation
│   │   └── realtime/       #   multiplayer race rooms, matchmaking, bots
│   ├── drizzle/            #   SQL migrations (applied automatically on start)
│   └── test/               #   node:test unit + API + realtime tests
├── client/                 # React SPA → Vercel
│   └── src/
│       ├── pages/          #   Home, Test, Learn, Lesson, Games, Race, Daily, Leaderboard, Profile…
│       ├── games/          #   Nitro Race, Word Rain, Space Blaster, Balloon Pop, Bomb Defuse
│       ├── components/     #   typing area, results, charts, keyboard, race track, layout
│       ├── lib/            #   typing engines, sound, API client, text generation
│       └── store/          #   auth, settings, guest progress, toasts (Zustand)
├── render.yaml             # Render blueprint for the API
└── .github/workflows/ci.yml
```

The progression engine (`shared/src/progress.ts`) runs on the **server** for signed-in players and in the **browser** for guests. Both use the same rules, so a guest's XP and achievements match what the server computes when they sign up.

---

## 🚀 Run it locally

Requirements: **Node.js 20.19+** (22 LTS recommended). No database install is needed.

```bash
npm run install:all     # installs root, server and client dependencies
npm run dev             # API on http://localhost:4000 + web on http://localhost:5173
```

Open http://localhost:5173.

With no `DATABASE_URL` set, the API uses **PGlite**, a real Postgres compiled to WebAssembly, and stores data in `server/.data/`. To use a real Postgres locally, copy `server/.env.example` to `server/.env` and set `DATABASE_URL`.

Useful scripts:

| Command | What it does |
|---|---|
| `npm test` | Server unit, API and realtime tests (19 tests; in-memory DB) |
| `npm run typecheck` | Type-check server + client |
| `npm run build` | Production builds of both apps |
| `npm --prefix server run db:generate` | Generate a new migration after editing `server/src/db/schema.ts` |
| `npm --prefix server run db:studio` | Browse the database with Drizzle Studio (needs `DATABASE_URL`) |

---

## ☁️ Deploy (Neon/Supabase + Render + Vercel)

### 0. Push to GitHub
```bash
git init && git add . && git commit -m "MasterTyping"
git remote add origin https://github.com/<you>/mastertyping.git
git push -u origin main
```

### 1. Database: Neon **or** Supabase
**Neon** (recommended, works with default settings)
1. Create a project at neon.tech.
2. Copy the **pooled** connection string, e.g.
   `postgresql://user:pass@ep-xxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require`

**Supabase**
1. Create a project at supabase.com → *Connect* → **Session pooler** (port 5432; IPv4, which Render needs).
   `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres`
2. You'll also set `DATABASE_SSL=no-verify`, because Supabase's pooler uses its own certificate authority.

You don't need to create tables yourself. **The API applies the migrations automatically when it starts.**

### 2. API on Render
Option A: **Blueprint** (easiest). In Render, go to *New → Blueprint*, pick your repo, and it reads `render.yaml`.
Option B: **manual web service**:

| Setting | Value |
|---|---|
| Root directory | `server` |
| Runtime | Node |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |

Environment variables:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22.12.0` |
| `DATABASE_URL` | your Neon / Supabase connection string |
| `DATABASE_SSL` | *(empty for Neon)* · `no-verify` for Supabase |
| `JWT_SECRET` | a long random string, from `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_ORIGIN` | your Vercel URL, e.g. `https://mastertyping.vercel.app`. Add `,https://*.vercel.app` to also allow preview deployments. |

Once it's deployed, open `https://<your-service>.onrender.com/api/health`. It should return `{"status":"ok","db":"postgres",…}`.

> Render's free plan sleeps after 15 minutes of inactivity, so the first request after that takes ~30s. The app shows a friendly "server waking up" message. Upgrade the plan to keep it always on.

### 3. Frontend on Vercel
1. In Vercel, go to *Add New → Project* and import the repo.
2. **Root Directory: `client`**. Vercel detects Vite automatically, and `client/vercel.json` handles the SPA routing and caching headers.
   Keep *"Include files outside the root directory in the Build Step"* **enabled** (it's the default), because the client imports `../shared`.
3. Environment variables:
   - `VITE_API_URL` = `https://<your-service>.onrender.com`
   - `VITE_SITE_URL` = `https://<your-vercel-domain>` (used for canonical URLs)
4. Deploy, then put the final Vercel URL into Render's `CLIENT_ORIGIN` and redeploy the API.

### 4. SEO checklist
- Replace `mastertyping.vercel.app` in `client/public/robots.txt` and `client/public/sitemap.xml` with your domain.
- Submit the sitemap in Google Search Console.
- Optional: export `client/public/og-image.svg` to a 1200×630 **PNG** and point `og:image` at it. Most social networks don't render SVG previews.

---

## 🔐 Security notes
- Passwords are hashed with bcrypt (cost 11). Logins use a constant-time path so the response doesn't reveal whether an account exists.
- JWT bearer tokens (30 days), with Helmet, a CORS allow-list and rate limits on auth and result submission.
- All input is validated with Zod. SQL goes through Drizzle's parameterised queries.
- Result plausibility checks keep obviously forged scores off the leaderboards. A determined cheater could still fake human-looking results: client-side games can never be fully trusted.

## 🧭 Ideas for later
Password reset by email (Resend/Postmark), Google/GitHub OAuth, more languages and keyboard layouts (Dvorak, Colemak, AZERTY), ghost replays of your best run, team classrooms for teachers, seasonal ranked ladders, and a PWA offline mode.

---

Made with ❤️ for people who love the sound of a keyboard.
