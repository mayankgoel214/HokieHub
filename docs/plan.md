# Build plan

Each plan ends with tests passing, the app used for real in a phone-sized browser, and a review. Nothing is pushed until Mayank says so.

## Plan 1: foundation (done 27 Nov 2026)
- [x] Member rule: only a proven `@vt.edu` inbox, checked by the API (decision 3).
- [x] Four listing kinds in one feed, the research rules as tests, the face-value cap in the database too.
- [x] Search across title, body and details. Feed page measured at two statements.
- [x] Phone-first web app in Ashlar: feed, lanes, search, detail with the safety note.
- [x] Docker Compose for the whole stack, demo profile, CI workflow (not yet run on GitHub).

## Plan 1b: screens match the Ashlar prototype (done 27 Nov 2026)
- [x] Stone walls rebuilt to the prototype: small coursed stones, split stones, nine weighted tones per palette, lit and shaded edges, grain. Still pure and unit-tested.
- [x] Home: "Leaving soon" timetable of the next three rides (fetched separately so a busy market never hides them), "Fresh today" cards with price units and ticket stubs.
- [x] Lanes and search show rides as a timetable by departure, everything else as cards.
- [x] Detail: big move-in and move-out card (or departure, or game day), fact rows, Verified Hokie badge with member since, the safety box, a fixed Message bar.
- Left out on purpose: save hearts and share, because neither feature exists yet.

## Plan 1c: the post flow (done 27 Nov 2026)
- [x] Choose a lane, then one short form per kind on a phone: native date and time pickers, steppers, segmented choices, prices typed in dollars.
- [x] The API's rules run on the phone first (same limits, same Blacksburg calendar, same field names), with the face value cap shown live as the prototype's meter.
- [x] Ride and ticket titles write themselves from the details. Title, description and price survive switching lanes.
- [x] Submits through a server action so the token never reaches the browser; 10 second timeout; the API's 422 errors land on the same fields.
- Until sign-in exists the API answers 401 and the flow says so, keeping the listing on screen.

## Plan 2: sign in and post (needs Mayank: a new Supabase project)
- Supabase project with "Confirm email" on, email OTP only, and the `@vt.edu` rule also set as a sign-up hook so a Gmail address never gets a code.
- First real sign-in confirms the `amr` method names (decision 3, unverified).
- Close the email-change gap in decision 3: required Supabase settings plus a custom access-token hook carrying a confirmed-email claim, with a test.
- Listings whose game, ride or sublet end has passed leave the feed on their own (a scheduled job, no one has to open a screen).
- A database check that every listing has exactly its own kind's details row (review finding, cannot happen through the API today).
- A test against a real Supabase-signed (ES256) token, since the current tests sign RS256 locally.
- Read the Supabase session in `web/src/lib/session.ts` (the one seam the post flow is waiting on).
- My listings: mark pending, closed, delete.
- Labelled demo account for reviewers outside VT, credentials server-side only (a v1 lesson).

## Plan 3: messaging
- One conversation per listing and pair of members. Messages stored in Postgres, delivered live over WebSockets (Spring STOMP), with a test for ordering and for a member reading a chat they are not in.
- Rate limits in Redis (posting and messaging), so a scammer cannot blast every sublet.
- Report and block.

## Plan 4: photos and the AI that earns its place
- Photo upload to object storage with size and type checks, EXIF location stripped.
- Draft a listing from a photo (title, category, condition, a price range with reasons). The student edits and posts; nothing posts itself.
- Search that understands meaning: pgvector embeddings next to the full-text index, ranked together, measured against a fixed set of real student queries.

## Plan 5: launch readiness (needs Mayank)
- Host for the API (a plain Docker image), Vercel for web, Sentry, PostHog.
- `launch-check` and `security-audit` skills.
- The name question (decision 7) and a terms page.
