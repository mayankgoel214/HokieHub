# Hosting the rebuild

## Railway instead of Fly.io (27 Dec 2026, evening)

Mayank said of HokieHub "Use Railway for this" and "I dont wanna spend money". Railway's Free plan needs
no card, and the old version already runs there. So Railway is now the pick for the server, and the rest
of the plan below (Neon, Brevo, Turnstile, a new Vercel project) stands. `api/fly.toml` stays as the fallback.

**It fits, measured with a hard 512 MB limit, 1 CPU and no swap (Railway has none to offer):** 332 MB
after sign-in, and 12 photos of 23 megapixels sent six at a time were all saved in about 6 seconds each. The memory
filled up (that includes file cache) but nothing was killed. Not yet run on Railway itself.

**What Free costs in comfort:** the server sleeps after 5 to 10 quiet minutes and takes up to a minute to
wake. The pages show "Waking HokieHub up" and fill in by themselves (`web/src/components/waking-up.tsx`).
An open chat should keep it awake, because its heartbeats are outgoing traffic. The $5 of monthly use covers
about 500 MB around the clock, by Railway's own figure.

**Free allows three services in a project, and the old version uses all three** (its API, Postgres and Redis).
So at launch the existing `api` service is pointed at the new code. The old site stops loading listings at
that moment, so switch hokiehub.vercel.app in the same sitting. Leave the old Postgres where it is.

**Settings for that service** (root folder `api`, branch `neon-auth`, serverless on, one replica only):
`LOCAL_REDIS=true`, `JAVA_HEAP_PERCENT=50`, `SPRING_DATASOURCE_HIKARI_MINIMUMIDLE=0`,
`SPRING_DATASOURCE_HIKARI_IDLETIMEOUT=60000`, `SPRING_DATASOURCE_HIKARI_KEEPALIVETIME=0`, then the names listed at
the top of `api/fly.toml`. The three HIKARI lines matter twice here: an open database connection would
keep both Neon and the server awake. Remove the old version's `JAVA_TOOL_OPTIONS`, and never set
`SPRING_PROFILES_ACTIVE=demo` live. Set these in Railway, not in a `railway.json`: that format is
deprecated, and Railway supports existing files only until 1 January 2027.

Sources: https://docs.railway.com/pricing/free-plan, https://docs.railway.com/reference/app-sleeping,
https://docs.railway.com/reference/config-as-code

---

## Launch plan on Neon (27 Dec 2026)

Proposed. No account or service here is set up. It replaces the Supabase plan below, which is kept for reference.
Prices are from the vendors' own pages, read on 27 Dec 2026.

| Piece | Pick | Free allowance | Why, and the runner-up |
|---|---|---|---|
| Database | Neon | 1 GB, 100 compute hours a month, no card | Tested on a copy |
| Photos | Neon Object Storage | 5 GB; 5 GB a month of downloads, shared with the database | Same account, S3 protocol, public-read buckets. Runner-up Cloudflare R2: 10 GB and free downloads, but needs its checkout step and our own domain |
| Server | Fly.io, shared-cpu-1x with 512 MB | $5 of use a month, card needed | About $3.69 a month (2.19 plus 0.25 GB at $6), so inside the allowance and always awake. Runner-up Cloud Run |
| Code emails | Brevo | 300 a day, no card | Separate from Lobbyee. Resend is 100 a day, and one account would share that with Lobbyee |
| Website | New Vercel project, Hobby | $0, non-commercial | As before |
| Redis | Inside the server's own machine | $0 | Upstash allows one free database per account |

**Why not Cloud Run first:** an open chat counts as active time. The free tier is about 66 hours a
month at 1 CPU, then about 7 cents an hour, and it takes 11 seconds to wake. It stays the fallback:
`scripts/deploy-api.sh` already targets it.

**Measured locally on the Neon copy:** with a 512 MB limit and 1 CPU the API starts in 11 seconds,
uses about 340 MB, and accepts photo uploads. **Not yet proven:** a shared Fly CPU, Redis in the same
machine, load from many students, Neon's real photo storage (tests used the local S3 stand-in),
and whether codes land in vt.edu inboxes rather than spam.

**Built 27 Dec 2026, on the local `neon-auth` branch (decision 21):** the code limit per email address,
the bot check, the Brevo sender, Redis inside the API's machine, and `api/fly.toml`. Checked together
on one machine with 512 MB, 1 CPU and 512 MB of swap: sign-in, posting, Redis coming back by itself
after being killed, and six 23 megapixel photos uploaded at once. That last one filled the memory
(511 of 512 MB) but nothing failed. The website shrinks photos first, so real uploads are far lighter.

**Neon would have run out.** The API's database pool pings its connections every 2 minutes by
default, which would stop Neon from ever sleeping. At Neon's smallest size (0.25) a month awake is
about 180 compute hours, and the free plan stops at 100. `api/fly.toml` turns the pings off and lets
idle connections close, and Fly's health check no longer asks the database.

**Still not proven:** the bot check against Cloudflare itself and Brevo against its real service (both
need the accounts; tests use stand-ins), and everything in "Not yet proven" above except Redis.

**Steps once the accounts exist (each needs Mayank's yes):**
1. Neon: a new, empty project. `web/scripts/auth-db.mts` makes the sign-in tables; the API makes its own on first start.
   (The test database has the `codeLimit` table since 27 Dec. Do not launch on it: it holds demo data.)
2. Cloudflare Turnstile: one widget for the site's address. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` go to Vercel.
3. Brevo: verify the sending domain, then `BREVO_API_KEY` and `EMAIL_FROM` go to Vercel. With a real sender and no Turnstile keys, sign-in refuses to start.
4. Vercel: a new project with the names in `web/env.neon.example`.
5. Fly: fill in `[env]` in `api/fly.toml`, `fly secrets set` the rest, then `fly deploy --ha=false` from `api/`.
6. Sign in with a real @vt.edu address, then the `launch-check` and `security-audit` skills.

**The old version:** its Railway API last failed to deploy on 29 Aug 2026 and is stopped. Its Postgres
is offline but the volume still holds 201 MB (including Postgres's own files, so not proof of users).
To count users: Supabase dashboard, the old HokieHub project, Authentication, Users. Or start the
Railway Postgres briefly and count rows in `users`. Do not delete either until that is known.

**Needs Mayank:** the Fly, Brevo and Cloudflare (free, for the bot check) accounts, the user count, and a yes to push, create the keys and deploy.

Sources: https://neon.com/pricing, https://neon.com/docs/storage/overview, https://fly.io/pricing/,
https://fly.io/changelog/introducing-the-free-plan.md, https://cloud.google.com/run/pricing,
https://docs.cloud.google.com/run/docs/triggering/websockets,
https://help.brevo.com/hc/en-us/articles/208580669, https://resend.com/pricing,
https://developers.cloudflare.com/r2/pricing/, https://upstash.com/docs/redis/overall/pricing

---

# Earlier plan, on Supabase

Written 5 Dec 2026. Proposed (decision 19); nothing here is set up yet. Prices are from the
sources at the bottom, read on 5 Dec 2026, and some come from third-party summaries rather than
the vendors' own pages: check each pricing page when signing up.

## The shape

```
Phone ──► Vercel (Next.js web, new project on the rebuild branch)
              │  server-side calls with the student's token
              ▼
          Cloud Run (the Spring Boot API, our Docker image as is) ──► Gemini (drafts)
              │            │            │
              ▼            ▼            ▼
   Supabase Postgres   Upstash Redis   Supabase Storage (photos, S3 protocol)
   (+ pgvector)        (limits, chat fan-out)
              ▲
   Supabase Auth (sign-in codes by email through Resend)
```

One Supabase project does sign-in, the database and photo storage. One Google Cloud project
(the one the Gemini key already bills to) runs the API. Vercel serves the pages.

## Why each piece

| Piece | Choice | Why | Cost to start |
|---|---|---|---|
| Web | Vercel, a **new** project | Next.js is made for it; the v1 project keeps deploying `main` untouched | Hobby: $0 (non-commercial use only) |
| API | Google Cloud Run | Runs our Dockerfile unchanged, same Google account and billing as the Gemini key, WebSockets supported, free tier covers a small app | $0 at low traffic with no warm instance |
| Database | Supabase Postgres | Already the sign-in provider; has pgvector for the search plan | Free: 500 MB, pauses after 1 week idle |
| Photos | Supabase Storage | Decision 16; the code speaks S3 | Free: 1 GB |
| Redis | Upstash | Hosted Redis with a free plan; our use is small (rate-limit counters, chat fan-out) | Free: 500K commands a month |
| Sign-in email | Resend through Supabase custom SMTP | Supabase's built-in email only reaches the project's own team, 2 an hour | Free: 100 emails a day, needs a domain |
| Bot check | Cloudflare Turnstile in Supabase Auth | Free, and Supabase supports it | $0 |

**Total while it is a demo:** about $0 a month, plus a domain (about $10 to $15 a year,
estimate) which email needs.
**At a real launch:** Supabase Pro ($25/month, no pausing, backups) and one always-warm API
instance (about $10/month, estimate) are the two upgrades worth paying for.

## The trade-offs to know

- **Cold starts.** With no warm instance, Cloud Run stops the API when nobody uses it. The API
  takes about 11 seconds to start (measured locally), so the first visitor after a quiet spell
  waits that long. Fine for a demo; set one minimum instance before real students use it.
  The alternative is Fly.io: a small always-on machine for a few dollars a month (third-party
  figures, about $2 for 256 MB), no free tier.
- **Chat sockets close after at most 60 minutes on Cloud Run.** The chat page already
  reconnects by itself every 4 seconds, so a student sees "Reconnecting" for a moment.
- **Supabase free pauses after a week with no activity.** Someone has to press Restore. Pro removes this.
- **Vercel Hobby is for non-commercial use.** HokieHub is a free student project with no ads,
  which fits. If it ever earns money, move to Pro ($20/month).
- **Upstash free is 500K commands a month.** Every rate-limit check is two commands, so this is
  plenty for a pilot and the first thing to watch after launch.

## Security work before going live

1. **Turn off Supabase's Data API for `public`** (or the whole Data API). Our tables live in
   `public`; Supabase exposes that schema over REST by default, and our tables have no
   row-level security because only the API reads them. The web app uses Supabase only for
   sign-in, so nothing breaks. This is the most important switch on this page.
2. The API connects to Postgres with its own password from the pooler connection string, kept
   in Google Secret Manager, never in the repo.
3. The `GEMINI_API_KEY`, Supabase S3 keys and Upstash password go into Secret Manager too.
4. `CORS_ALLOWED_ORIGINS` is set to the Vercel address only.
5. Run the `launch-check` and `security-audit` skills (Plan 5) before inviting students.

## Order of work

**Mayank (accounts, money and consent; about an hour):**
1. Create the Supabase project (free) and the Upstash Redis database (free), both in a US East region.
2. Buy or choose a domain, verify it in Resend, and add Resend's SMTP details in Supabase Auth settings.
3. Turn on Turnstile in Supabase Auth (Cloudflare, free).
4. Confirm the Google Cloud project that holds the Gemini key has billing on, and enable Cloud Run.
5. Say yes to pushing the `rebuild` branch to GitHub. Note: the old Vercel project builds a
   preview of every pushed branch, so it will try to build `rebuild` too. Harmless, and it can be
   turned off in that project's settings (Ignored Build Step).
6. Create a new Vercel project from the repo, root directory `web`, branch `rebuild`.

**Claude (code and config, after those exist):**
1. Push the Supabase migration (the sign-in hooks) and the auth settings from `supabase/config.toml`
   to the new project; create the `listing-photos` bucket.
2. Add the settings Upstash needs (TLS) to the API config.
3. Build and deploy the API image to Cloud Run with secrets from Secret Manager; check Flyway
   creates the tables on first start (the hook functions already in `public` may need Flyway's
   baseline setting; it will be checked on the first deploy, not guessed).
4. Set the Vercel environment variables (API address, WebSocket address, Supabase URL and
   publishable key).
5. Sign in with a real `@vt.edu` address end to end, post with a photo, draft from a photo, chat
   between two accounts, and report the results.

## Sources

- Cloud Run pricing and free tier: https://cloud.google.com/run/pricing
- Cloud Run WebSockets (60 minute request limit, reconnect): https://docs.cloud.google.com/run/docs/triggering/websockets
- Supabase pricing and free plan: https://supabase.com/pricing
- Supabase default email limits and custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp and https://supabase.com/docs/guides/auth/rate-limits
- Upstash Redis billing: https://upstash.com/docs/redis/overall/billing
- Vercel Hobby limits: https://vercel.com/docs/limits (summarised by third-party guides; the non-commercial clause is quoted in several)
- Resend pricing: https://resend.com/pricing
- Fly.io, Render, Railway comparison (third party): https://dev.to/pavel-hostim/render-vs-railway-vs-flyio-pricing-compared-2026-2e5p
