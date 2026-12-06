# Hosting the rebuild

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
