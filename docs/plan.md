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

## Plan 2a: sign in, locally (done 28 Nov 2026)
- [x] Local Supabase with the VT-only sign-up hook and the confirmed-email token hook (decision 3 gap closed).
- [x] Emailed 6 digit code sign-in on the phone; the post screen asks to sign in first and returns there.
- [x] API accepts Supabase's ES256 tokens (it refused them before; caught by sending a real token).
- [x] A real listing posted end to end: code, token, API checks, saved, shown in the feed.

## Plan 2b: the real project (needs Mayank: a new Supabase project)
- Create the project, apply `supabase/migrations`, enable both hooks, copy the auth settings from `supabase/config.toml` (10 minute codes, confirmations on, phone and anonymous off), and set up an email sender.
- Turn on Turnstile or hCaptcha for sign-in, so guessing a 6 digit code from many IPs is impractical (security review, 28 Nov).
- Keep the API refusing password-only tokens: someone could pre-register a password account for a student's address, and that check is what stops it (security review).
- Serve the JWKS and issuer over https, and set `site_url` and redirect URLs to the real domain.
- A database check that every listing has exactly its own kind's details row (review finding, cannot happen through the API today).
- A test against a real Supabase-signed (ES256) token, since the current tests sign RS256 locally.
- Labelled demo account for reviewers outside VT, credentials server-side only (a v1 lesson).

## Plan 3: messaging (done 28 Nov 2026, except report and block)
- [x] One conversation per listing and asker, stored in Postgres; outsiders get 404; a trigger refuses messages from outside the conversation.
- [x] Live delivery over WebSockets (STOMP), fanned out through Redis so it works with several API instances. Tested with real sockets, and live between two signed-in test students.
- [x] Redis rate limits: 20 messages a minute, 30 new conversations an hour.
- [x] Chats tab with unread dots, a thread with the safety note for the deal's kind, catch-up after a reconnect.
- [x] Report and block (decision 13), with thresholds that act without a moderator, and `docs/moderation.md` for review until there is an admin screen.
- [x] Rate-limit posting listings too: 20 a day per student (Redis, outside the transaction), and the post screen shows the reason.
- [x] An unread dot on the Chats tab itself (one indexed query, streamed in so no page waits for it).
- [ ] A push notification when the app is closed (needs a hosted site and a push service).

## My listings (done 28 Nov 2026, decision 14)
- [x] "Your listings" on the You tab: every listing in every state, newest first, closed ones folded away.
- [x] Mark pending, put back on the feed, and close with the lane's own word (sold, taken, full); closing takes a second tap because it is final.
- [x] The owner's listing page carries the same buttons; visitors see a pending note.
- [x] A held listing tells its owner why it is hidden and can still be closed.
- [x] A paused student is told so on the You tab (`/api/me` now says `paused`).
- [x] Listings whose ride has left, game was played or sublet ended leave the feed on their own, by Blacksburg's date. A filter in the feed query, so no scheduled job is needed; the page stays reachable from old chats.

## Next, before real students
- [x] The Reports screen for held listings and paused people, with an append-only audit log (decision 15).
- Reading the chats behind a report about a person from the screen (today: the SQL in `docs/moderation.md`).
- Tell an owner when their listing is held, and a person when they are paused, outside the app too (email or push). In the app it is done.
- A real contact address for "write to the HokieHub team" (needs Mayank).

## Plan 4: photos and the AI that earns its place
- [x] Photo upload (decision 16): up to 6 per listing, shrunk on the phone, rebuilt by the API with no metadata, stored in S3-compatible storage. Done 29 Nov 2026.
- [x] Draft a Market listing from a photo (decision 17): title, category, condition, description and a price range with a reason. Fills only empty fields; the price is offered, never filled. Off until an API key is set. Done 29 Nov 2026; moved to Gemini 5 Dec 2026 (decision 18).
- Measure the drafts: 30 real student photos with the price each actually sold for, scored for title, category and price range. Needs a real key, so it costs a little (needs Mayank's yes).
- Search that understands meaning: pgvector embeddings next to the full-text index, ranked together, measured against a fixed set of real student queries.

## Plan 5: launch readiness (needs Mayank)
- Host for the API (a plain Docker image), Vercel for web, Sentry, PostHog.
- `launch-check` and `security-audit` skills.
- The name question (decision 7) and a terms page.
