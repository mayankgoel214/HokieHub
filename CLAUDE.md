# HokieHub (rebuild)

A campus exchange for Virginia Tech students, only for verified `@vt.edu` accounts. Rebuilt from the ground up starting 27 November 2026 on the `rebuild` branch. It is a resume project for Mayank, so the engineering must be real: tested, measured and explained.

Read [docs/brief.md](docs/brief.md) first, then [docs/decisions.md](docs/decisions.md). Decisions marked "proposed" were taken by Claude while Mayank was away and are his to confirm or change.

## How we work here
- Record every product or technical decision in `docs/decisions.md` with the reason.
- Research and cite before proposing. Say what is unverified.
- Never use em dashes in any written output (docs, UI copy, commits).
- Phone first. Design every screen for a student holding a phone, then widen it.
- AI only where it does real work (drafting a listing from a photo, search that understands meaning). Never for things a plain form or a tap does better.
- Tests first for business rules. Integration tests run against real Postgres through Testcontainers, never an in-memory database.

## Layout
- `api/`: Java 25, Spring Boot 4, PostgreSQL 17 + pgvector, Flyway, Redis. Domain rules live here.
- `web/`: Next.js 16 App Router, TypeScript strict, Tailwind v4. Pages and rendering only.
- `docs/`: brief, decisions, research, design.

## Running it
No JDK is installed on this Mac on purpose (nothing global). Java builds and tests run in Docker:

```bash
supabase start                               # local sign-in (ports 5632x); codes land at http://127.0.0.1:56324
docker compose up -d --build                 # Postgres, Redis, S3Mock (photos, :9095) and the API (demo listings)
scripts/mvn.sh test                          # unit tests in a Java 25 container
scripts/mvn.sh verify                        # adds Testcontainers integration tests
cd web && cp .env.example .env.local && pnpm install && pnpm dev   # http://localhost:3000
```

Drafting a listing from a photo (decisions 17, 18) uses Gemini and is off unless `GEMINI_API_KEY` is set in the root `.env` (gitignored) before `docker compose up`. Never read or print that file. Tests never call the real Gemini API: `FakeGemini` in the test support plays it locally. Never run anything that spends on the real API without Mayank's yes.

## Earlier version: reference only
- The first HokieHub (Next.js + Spring Boot 3.5 marketplace, live at hokiehub.vercel.app) is tagged `v1-final` and checked out read-only at `~/projects/HokieHub-v1`.
- Learn from it, never copy from it without saying so. Never edit, run or deploy anything there.
- `main` still holds v1 and Vercel deploys from it. Do not push `rebuild` or merge into `main` until Mayank says so.

## Rules that must not break
- A member is a token that passes every check in `VtMemberTokenValidator`, including `hh_email_confirmed` from the Supabase hook. Never loosen one without a decision.
- `supabase/signing_keys.json` is a private key. It stays gitignored.
- The chat socket only delivers. Never allow a STOMP command beyond CONNECT, STOMP, SUBSCRIBE, UNSUBSCRIBE and DISCONNECT; `LiveChatIT` sends raw forged frames to prove it.
- A demo database created before 28 Nov 2026 still has a `V1000` row in `flyway_schema_history`; delete that row once (or reset the volume) and restart the API.
- Demo data is a repeatable migration (`db/demo/R__*.sql`, idempotent), never numbered. A numbered demo migration (V1000) once blocked every later schema migration on databases with the demo loaded; `DemoDataIT` guards it.
- Never print or commit secrets. Keys live in `.env.local` (gitignored).
- Never run `vercel link` or `vercel env pull` in the repo root: the CLI rewrites the root `.env.local` with the Vercel project's variables (it did on 5 Dec 2026). Deploy with `vercel deploy --cwd` from a folder that is already linked, or use the Vercel API.
- The Vercel CLI does not read `.gitignore`; `.vercelignore` keeps every upload to the `web` folder. Never delete or loosen it. A project's first CLI deploy goes to production, not preview.
- Every write endpoint goes through one ownership check in the service layer.
- No money moves through the app. Students pay each other off platform.
- Do not use Virginia Tech logos, the HokieBird or the VT wordmark. Colors and campus textures only.
