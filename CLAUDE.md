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
docker compose up -d db redis                # Postgres + Redis for local dev
scripts/mvn.sh test                          # unit tests in a Java 25 container
scripts/mvn.sh verify                        # adds Testcontainers integration tests
cd web && pnpm install && pnpm dev           # http://localhost:3000
```

## Earlier version: reference only
- The first HokieHub (Next.js + Spring Boot 3.5 marketplace, live at hokiehub.vercel.app) is tagged `v1-final` and checked out read-only at `~/projects/HokieHub-v1`.
- Learn from it, never copy from it without saying so. Never edit, run or deploy anything there.
- `main` still holds v1 and Vercel deploys from it. Do not push `rebuild` or merge into `main` until Mayank says so.

## Rules that must not break
- Never print or commit secrets. Keys live in `.env.local` (gitignored).
- Every write endpoint goes through one ownership check in the service layer.
- No money moves through the app. Students pay each other off platform.
- Do not use Virginia Tech logos, the HokieBird or the VT wordmark. Colors and campus textures only.
