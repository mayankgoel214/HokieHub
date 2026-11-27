# Lessons from HokieHub v1

v1 lived from August to September 2026: Next.js 16 on Vercel, Spring Boot 3.5 on Railway, Supabase Auth, 7 Flyway migrations, 78 tests. It is tagged `v1-final` and checked out read-only at `~/projects/HokieHub-v1`. Nothing here is copied; these are the things to keep doing and to stop doing.

## Keep
- **A real backend with real rules.** One ownership check that every write passes through, validation at the boundary, RFC 7807 error bodies. Interviewers ask about exactly this.
- **Measured claims.** The N+1 fix was proven by reading Hibernate's statement counter (62 statements down to 2), not by reasoning. Every performance claim in the rebuild gets a test that measures it.
- **Testcontainers against real Postgres.** It caught CHECK constraints, `text[]` mapping and a Hibernate flush-order bug that an in-memory database would have hidden.
- **Supabase as the identity provider, the API validates the JWT.** No second account system.
- **Writing commit messages that explain the bug.** v1's history reads like a set of small case studies. Keep that.

## Stop
- **Claiming more than the code does.** The site said "verified @vt.edu accounts only" while email confirmation was switched off, so anyone could sign up as an address they did not own. Rule for the rebuild: the API itself refuses any token whose email is not a confirmed `@vt.edu` address, and a test proves it. Copy says only what a test proves.
- **Search that only reads the title.** "bike" found no bikes because the category was not searched. Search must cover title, description and category from day one, and be tested with real student words ("mini fridge", "sublease", "ride to NoVA").
- **An AI result cached forever after one bad run.** A failure or a "no answer" must be retryable. Successes are cached, non-answers expire.
- **Truncated model output parsed as JSON.** Set output limits with headroom, use structured output, and log the length when parsing fails.
- **Fighting the host.** Railway's builder never worked, so CI built the image and Railway pulled it. Pick a host where a plain Docker image deploys on the first try (decided later, needs Mayank's accounts).
- **A marketplace that is only a marketplace.** v1 covered buying and selling. Students also need subleases and rides, which today live in scattered Facebook groups and GroupMe chats (see `01-students-and-channels.md`).
- **A demo account bolted on at the end.** Reviewers outside VT cannot get an `@vt.edu` address. Plan a clearly labelled demo mode from the start.
