# HokieHub

Sublets, tickets, rides and stuff, only between verified Virginia Tech students.

Students at VT already trade constantly: sublets every semester, rides home every break, student tickets every home game. It happens in Facebook groups and GroupMe chats with no search and no idea who is on the other end, which is where the scams are (VT Police and the FTC both name these groups). HokieHub gives each of those a home where every person proved they own a `@vt.edu` inbox.

Not affiliated with Virginia Tech.

**Stack:** Java 25 · Spring Boot 4.2 · PostgreSQL 17 · Flyway · Redis · Testcontainers · Next.js 16 · TypeScript · Tailwind v4 · Docker

## Run it

```bash
supabase start                   # local sign-in; codes arrive at http://127.0.0.1:56324
docker compose up --build        # Postgres, Redis, S3Mock (photos) and the API with demo listings
cd web && cp .env.example .env.local && pnpm install && pnpm dev
```

| | |
|---|---|
| Web | http://localhost:3000 |
| API | http://localhost:8080/api/public/listings |
| API docs | http://localhost:8080/swagger-ui.html |

## Tests

```bash
scripts/mvn.sh verify            # API: unit + integration tests against real Postgres (Java runs in Docker)
cd web && pnpm test && pnpm typecheck && pnpm lint
```

## Design notes

**Membership is enforced three times, not by the sign-in page.** A Supabase hook refuses any sign-up that is not exactly `@vt.edu` before a code is ever sent, a second hook stamps each token with whether its email was confirmed, and the API checks it all again. A token passes only if its email is exactly `local@vt.edu` (no `cs.vt.edu`, no `vt.edu.evil.com`), the session is not anonymous, and its `amr` claim records a method that sent a code to the inbox. A password alone proves nothing about the address. The integration tests sign real RS256 tokens and run them through the production validator chain, so a Gmail token signed by the trusted key is still refused.

**Four kinds, one feed.** Sublets, tickets, rides and market items share a base row and keep their own columns NOT NULL in their own table (JPA JOINED inheritance). One feed and one search span all four.

**The rules come from research, and are tests.** A sublet is two weeks to a lease long. A ride leaves in the future and goes somewhere else. A student ticket can never be listed above face value, because VT bans it: the service refuses with the reason, and a deferred constraint trigger refuses it in the database too, so no code path can list one.

**Measured, not assumed.** A feed page costs two SQL statements whatever its size, read from Hibernate's own statement counter in a test. Page size is capped server-side.

**Search finds what students type.** Words from each kind's details (the area, the destination, the opponent, the category) are indexed with the title and body, weighted, in a Postgres `tsvector`. "bike", "sublease", "NoVA", "football" and "tutoring" each find their listing.

**Live chat that survives more than one server.** Messages are sent through one REST endpoint (participant check, rate limit in Redis) and delivered over WebSockets (STOMP). Each saved message is published to a Redis channel after the transaction commits, and every API instance pushes it to the sockets it holds. Tested with real sockets against a running server, real Postgres and real Redis, including a test that watches the Redis channel.

**A wall of Hokie Stone instead of a stock photo.** A listing without a photo gets its own stretch of ashlar wall, generated from its id: the same listing always looks the same and no two look alike.

See [docs/brief.md](docs/brief.md), [docs/decisions.md](docs/decisions.md) and [docs/plan.md](docs/plan.md).
