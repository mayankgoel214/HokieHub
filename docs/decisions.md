# Decisions

Taken on 27 November 2026 while Mayank was away, because he asked for the rebuild to keep moving without questions. Each is **proposed**: Mayank confirms, changes or reverses it. Product calls are his; technical calls were delegated to Claude.

## 1. Start from the ground up, keep v1 as reference
**Proposed.** The rebuild lives on branch `rebuild`, empty at the start. v1 is tagged `v1-final` and checked out read-only at `~/projects/HokieHub-v1`. `main` (and the live Vercel site) is untouched.
**Why:** the same pattern as Tyushan: learn from the old build without inheriting its shape. Nothing is lost and nothing is pushed.

## 2. Four lanes: Sublets, Tickets, Rides, Market
**Proposed.** Ranked by pain in research 01: trusted subleases, face-value ticket handoffs, a ride board for breaks, then buy and sell. Services (tutoring) sit inside Market.
**Why:** v1 covered only buying and selling, which is the one thing Facebook Marketplace already does acceptably. The other three have no good home at VT.
**Gave up:** lost and found, events, housing reviews. Possible later.

## 3. A member is a proven `@vt.edu` inbox, checked by the API on every request
**Proposed, built.** The API refuses a token unless the email is exactly `local@vt.edu` (no subdomains such as `cs.vt.edu`, no lookalikes), the session is not anonymous, and the token's `amr` claim records a method that sent a code or link to the inbox (`otp`, `magiclink`, `email/signup`). Sign in is by emailed code only.
**Why:** v1 claimed verified accounts while anyone could sign up as an address they did not own (research 02).
**Verified 28 Nov 2026 against local Supabase:** signing in with an emailed code records `amr` method `otp`, and tokens are signed ES256. (Spring's decoder accepted only RS256 by default and refused every real token until ES256 was allowed; `SupabaseKeySetTest` now guards it.)
**Gap closed 28 Nov 2026:** `amr` records how someone signed in, not that the email now in the token was confirmed. Two Supabase Auth hooks (`supabase/migrations/20261128000000_hokiehub_auth_hooks.sql`) now (a) refuse any sign-up that is not exactly `local@vt.edu` before a code is sent, and (b) stamp every token with `hh_email_confirmed`, which the API requires. Required project settings, already set in `supabase/config.toml`: email confirmations on, secure changes on, phone sign-up off, anonymous sign-in off. The real project must use the same hooks and settings.
**Gave up:** alumni and other schools' students. `cs.vt.edu` style addresses are refused until someone needs them.

## 4. No money moves through HokieHub
**Proposed.** Prices are shown, payment happens between students.
**Why:** holding money means money-transmitter rules, fraud and chargebacks. The scams in research 01 all start with paying before seeing; the app warns at that moment instead.

## 5. Tickets are capped at face value
**Proposed.** A ticket listing cannot be priced above the face value the seller enters, and the transfer itself happens through the official HokieSports or SeatGeek flow.
**Why:** VT bans resale above face value and can remove ticket privileges (research 01).

## 6. Stack
**Decided by Claude (delegated).**
- API: Java 25, Spring Boot 4.2, Spring Security resource server, Spring Data JPA, Flyway 13, PostgreSQL 17 with pgvector, Redis 7, springdoc 3.2. Integration tests with Testcontainers 2 against the same Postgres image.
- Web: Next.js 16 App Router, TypeScript strict, Tailwind v4, pnpm.
- Identity: Supabase Auth (emailed code), the API verifies its JWT against the project's JWKS.
- Local: Docker Compose for Postgres and Redis. Java builds run in a Java 25 container (`scripts/mvn.sh`), because nothing is installed globally on this Mac.
**Why Java and not Next.js API routes:** a resume project should show a backend with a real domain, and v1 already proved this split works. Spring Boot 4 and Java 25 are the current releases (checked on Maven Central today).
**Hosting:** not decided. Needs Mayank's accounts.

## 7. Name
**Proposed: keep "HokieHub" for now.** "Hokie" is a VT trademark and VT asks for written permission for its marks on websites (research 01). Fine for a portfolio; before any real launch, ask licensing@vt.edu or rename.

## 8. Design: "Ashlar" (Hokie Stone)
**Proposed, built.** Warm stone paper, maroon for anything you read as HokieHub or tap to commit, orange only for time (leaving soon) and the Post button. Bricolage Grotesque for display, Instrument Sans for everything else, both free (OFL). A listing without a photo gets a generated stretch of ashlar wall from its id.
**Why:** of the three directions in `docs/design/01-research-and-directions.md` (Ashlar, Sandman, Drillfield), Ashlar is the most unmistakably Blacksburg with no trademark risk, and warm and calm suits the lanes where strangers must trust each other (sublets, rides). Prototypes of all three are in `docs/design/prototypes/` for comparison.
**Never used:** VT logos, the HokieBird, the VT wordmark, the Pylons or "Ut Prosim". VT's own fonts are not used either, so it never looks like an official university page.
**Not designed yet:** dark mode.

## 9. Browsing is public, everything else needs a member
**Proposed, built.** Anyone can read the feed and a listing. Posting, messaging and changing need a member token. Members' emails are never returned by the API, only a display name.
**Why:** people evaluating the project from outside VT can see it working, and a student can look before signing in. Sublets show an area, never a street address.
**Open:** whether Mayank prefers a members-only feed for privacy. Easy to switch: one line in `SecurityConfig`.

## 10. Local Supabase for development
**Decided by Claude (delegated), 28 Nov 2026.** Sign-in runs against a local Supabase stack (`supabase start`, ports 5632x so it never collides with Lobby's 5432x or Tyushan's 5532x), with only the database, auth, gateway and test inbox running. Codes arrive in the local inbox at http://127.0.0.1:56324, never a real mailbox. The signing key is generated locally and gitignored.
**Why:** sign-in and posting can be built and tested end to end today, with no account and no money, and the hooks and settings are the same files the real project will use.
**Still needs Mayank:** the real Supabase project, its email sender (Supabase's built-in sender is rate limited and not for production), and the same two hooks enabled there.

## 11. Sign in with a 6 digit code, not a link
**Proposed, built.** The email carries a code typed into the app, never a magic link.
**Why:** a link opens in the mail app's own browser on a phone, not the one the student started in, so it loses the half-written listing and signs in the wrong browser.

## 12. Messaging: send over REST, deliver over WebSockets, fan out through Redis
**Decided by Claude (delegated), 28 Nov 2026.** A message is sent with a plain REST call, the one path that has the participant check, the length rule and the rate limit. WebSockets only deliver: a student's socket may listen only to their own inbox and cannot send. Each saved message is published to a Redis channel after the database commit, and every API instance delivers it to the sockets it holds.
**Why:** one write path is easier to secure and test than two. Redis fan-out means live chat keeps working when the API runs as more than one instance, and nobody is shown a message that was rolled back.
**Hardened after review (28 Nov 2026):** the socket accepts only CONNECT, SUBSCRIBE, UNSUBSCRIBE and DISCONNECT. Refusing SEND alone let a client MESSAGE frame push a forged message onto another student's screen; a raw-frame test now proves it cannot. A socket stops receiving the moment its token expires, and the browser reconnects with the refreshed one or stops on sign-out. Heartbeats every 10 seconds catch dead phone connections. Redis calls time out after 500 ms and the rate check runs outside the database transaction, so a slow Redis cannot drain the connection pool.

## 13. Report and block run themselves
**Proposed, built 28 Nov 2026.** There is no moderator yet, so the rules act on their own (the "recurring things run themselves" principle from Tyushan applies here too):
- **Report a listing** with a reason: scam, fake sublet, ticket above face value, prohibited item, other. When three different students have reported the same listing, it leaves the feed and its page until it is reviewed. The owner still sees it in their own listings.
- **Report a person** from a chat, with a reason: scam, harassment, pretending to be someone, other. When three different students have reported the same person, they can no longer post listings or start new chats. Existing chats stay readable, so nobody loses a record of what was said.
- **Block a person:** neither of you can start a chat with the other or send in an existing one, and their chats leave your list. Blocking is silent; the other person sees only "You can no longer message this person." Undo it from your profile.
- A student can report each listing or person once, and at most 10 reports a day (Redis), so reports cannot be used to pile on someone.
**Why:** VT Police name pay-first ticket scams and fake sublet deposits as the common scams (research 01). Three independent reports is a threshold one angry person cannot meet alone.
**Tightened after review (28 Nov 2026):**
- A paused person's listings leave the feed and their pages, and nobody can start a new chat about them, so a paused scammer cannot keep trading.
- A person can only be reported by someone who has chatted with them. Every listing shows its owner's id, so otherwise three accounts could pause anyone.
- A reported listing cannot be deleted (it can be closed), so deleting cannot wipe the reports and reset the count.
- Reports arriving at the same moment are counted one after another (the listing or person row is locked), so the third always triggers the hold.
- A repeated report does not use up a daily slot, and the Redis check runs outside the database transaction.
**Needs Mayank:** someone to review held listings and restricted people. Until there is an admin screen, review is a database query, written down and tested in `docs/moderation.md`.
**Open:** whether a held listing should notify its owner, and whether three is the right number once real usage exists.

## 14. Owners manage listings from the You tab; no delete button
**Proposed, built 28 Nov 2026.** "Your listings" sits on the You tab, and the owner's own listing page has the same buttons: mark pending (off the feed, chats and page stay), put back on the feed, and close. The close button uses the lane's word: "Mark sold" for tickets and market, "Mark taken" for sublets, "Mark full" for rides. Closing is final (decision from Plan 1), so it takes a second tap with a one line warning. A listing whose ride has left, game was played or sublet ended gets a nudge to close it.
**Why no delete button:** deleting a listing deletes its conversations, so the person on the other side would lose the record of a deal. A reported listing also cannot be deleted (decision 13). Closing does everything a student wants from delete. The API still has delete for listings with no reports.
**Also built:** a listing leaves the feed by itself once its ride has left, its game day has passed or its sublet has ended, using Blacksburg's date (game day itself still shows). A paused student sees why on the You tab.
**Open:** whether students want to edit a listing's text or price. Not built; today they close it and post again.

## 15. A Reports screen for moderators, with a log nobody can rewrite
**Proposed, built 28 Nov 2026.** Moderators are a table (`moderators`) filled only with SQL, so no bug in the app can make someone a moderator. The screen lists hidden listings and paused people with each report's reason, note and time, never who reported. Decisions: put a listing back or close it for good; lift a pause or keep it. Each needs a written reason, and goes into `moderation_log` in the same transaction. The log has no foreign keys (it outlives deleted accounts) and a trigger refuses any update or delete, even from SQL.
**Reports are spent by a decision:** after a moderator puts a listing back or decides about a person, only reports made after that decision count toward the next threshold of three. Otherwise a single new report would re-hide a listing that three old reports had already pushed over the line.
**Not built:** reading the chats behind a person report from the screen (the SQL is in `docs/moderation.md`), and telling the owner or person the outcome outside the app.
**Needs Mayank:** who the first moderators are.

## 16. Photos go through the API, which rebuilds every image
**Proposed, built 29 Nov 2026.** Up to 6 photos per listing. The phone first draws each photo upright onto a canvas at most 1600 pixels long and sends that JPEG (a 4 MB camera photo becomes a few hundred KB). The API then trusts none of it: it reads the size from the file header and refuses anything over 24 megapixels before decoding (a few bytes can claim to be a 3.6 GB image), decodes only JPEG and PNG at a reduced size, at most two at a time, draws the pixels into a fresh image, and writes a new JPEG with no metadata at all. No GPS location, camera serial or file name survives. The file is stored under a random key in S3-compatible storage, and the row (order, width, height) in Postgres.
**Why through the API and not straight from the phone to storage:** a direct upload would store whatever the phone sent, location included. Stripping on the phone alone cannot be trusted, because anyone can skip the app and call storage.
**Storage:** Supabase Storage through its S3 endpoint, since sign-in is already Supabase. The code speaks plain S3 (AWS SDK), so R2 or S3 would also work. Locally and in tests it is S3Mock (Adobe, Apache 2.0), because the local Supabase keys are not readable from this session; bucket settings for the real project are in `supabase/config.toml`.
**Also:** photo files are deleted when the photo or the listing is deleted, after the database commit. 60 uploads a day per student. A closed listing takes no new photos; a paused student adds none; a listing held after reports keeps its photos frozen, and moderators see them on the Reports screen.
**Known limits:** a raw camera JPEG sent around the app keeps its pixels but may appear sideways (the API ignores the rotation tag along with all other metadata). Photos are public to anyone with the URL, which is random and unlisted; a held listing's photos stay reachable by URL. HEIC from an iPhone works in Safari; desktop Chrome cannot open HEIC and says so.
**Needs Mayank:** the Supabase Storage S3 keys and the bucket in the real project.

## 17. Drafting a Market listing from a photo
**Model changed by decision 18:** Gemini, not Claude. Everything else here still holds.
**Proposed, built 29 Nov 2026.** In the Market lane, a student can start from a photo. The API cleans the photo first (the same rebuild as decision 16, so no location or camera data leaves HokieHub), sends that JPEG to Claude, and gets back a suggested title, category, condition, a one or two sentence description and a price range in dollars with a one-line reason. The title and description fill in only if the student has not typed them yet; category and condition are set from the photo (they sit in plain sight, one tap to change); the price range is shown with a "Use" button, never filled in silently. Nothing is posted and nothing is stored: the draft lives only in the form until the student presses Post.
**Why Claude, and how:** the official Anthropic Java SDK, with structured output (a JSON schema built from a Java record, so the answer is always the right shape and the category and condition are always one of ours). Model `claude-opus-5-5` at low effort, set in `hokiehub.drafts.model` so it can be changed without code. Server-side refusal fallback is on (`fallbacks: default`), so a wrongly refused photo is retried on another model instead of failing.
**Why only Market:** a sublet, ticket or ride is facts a photo cannot show (dates, opponent, destination). A photo of a fridge says most of what a fridge listing needs.
**The API does not trust the answer either:** titles are cut to 90 characters, prices clamped to $0 to $10,000 and put in order, any sentence of the description holding a phone number, email, @handle or link is dropped and those are cut from the title and price reason (ISBNs, year ranges and model numbers stay), a service never gets a condition, and a photo the model says is not something to sell (a person, a screenshot, a dark blur) returns "fill it in yourself". The prompt tells the model to describe only the item, never people, and that text in the photo is information, not instructions. Even a fooled model can only fill a form the student reads before posting.
**Limits that protect the bill:** 15 drafts a day per student, 400 a day across HokieHub, at most 4 at once; a paused student cannot draft. Unlike the chat limits, these refuse when Redis is down. One try per draft (25 seconds, no retry), so a student waits at most about half a minute before typing it themselves, and every failure is logged. With no API key set the feature is simply off and the button does not appear.
**Tested without spending money:** the tests run the real SDK against a small fake Claude server inside the test, which checks what was sent (the cleaned photo, the model, the fallback setting) and plays back answers, refusals and outages. No test calls the real API.
**Unverified:** how well real drafts and price ranges match Blacksburg prices. That needs a real key and a set of real photos to measure; see the plan.
**Needs Mayank:** an Anthropic API key (`ANTHROPIC_API_KEY` for the API), and a yes that student photos may be sent to Anthropic. The screen says so before the student taps.

## 18. Drafting uses Gemini, not Claude
**Decided by Mayank, 5 Dec 2026.** He will supply a Gemini API key, so drafting (decision 17) calls Google's Gemini through Google's official Java SDK (`com.google.genai:google-genai` 2.7.0) instead of Anthropic's. The default model is `gemini-3.8-flash` (stable, takes images, supports structured output) at low thinking, changeable with `DRAFTS_MODEL` and no code change. `gemini-3.5-flash-lite` is the cheaper option.
**What carried over unchanged:** the photo is cleaned before it leaves; the answer is forced into a JSON schema built from the `Suggestion` record (so categories and conditions are only ours); HokieHub's own rules tidy it; the limits, the one try and the 25 second wait. Gemini has no server-side fallback like Claude's; a photo its safety filters block simply gets "fill it in yourself".
**Price (Google's pricing page, read 5 Dec 2026):** `gemini-3.8-flash` is $0.75 per million input tokens and $3.75 per million output tokens until 31 Dec 2026, then $1.50 and $7.50. A draft is roughly 1,500 tokens in and a few hundred out, so about a tenth of a cent now (estimate, not measured).
**Privacy, needs Mayank:** Google's pricing page says free-tier content is used to improve Google's products and paid-tier content is not. Student photos should go only through a key on a project with billing turned on. The screen tells students their photo goes to Google's Gemini.
**Where the key goes:** `GEMINI_API_KEY=` in the root `.env` (gitignored; `.env.example` shows the shape). Docker Compose reads it.
**Unverified:** real draft quality, as in decision 17. The SDK talks to the real API by its default address, which the tests do not exercise (they point it at a local fake).

## 19. Where the rebuild runs
**Proposed, 5 Dec 2026.** Web on a new Vercel project (the v1 project keeps deploying `main`), the API on Google Cloud Run (the same Google account that bills the Gemini key), database, sign-in and photos on one Supabase project, Redis on Upstash, sign-in email through Resend. About $0 a month as a demo; Supabase Pro and one warm API instance (about $35 a month together, partly estimated) at a real launch.
**Why:** each piece runs what we already have with no code rewrite, every piece has a free start, and nothing touches the live v1. The full reasoning, costs, trade-offs and order of work are in `docs/hosting.md`.
**Most important security step:** turn off Supabase's Data API for `public`, because our tables there have no row-level security (only the API reads them).
**Needs Mayank:** the accounts, a domain for sign-in email, and a yes to push `rebuild`.

## 20. Neon for the database, Better Auth for sign-in
**Proposed, 27 Dec 2026. Built and tested on the local `neon-auth` branch only; nothing is live or pushed.** Mayank wants every product except Tyushan on Neon. This would replace Supabase in decisions 3, 10 and 19.
**What:** the marketplace tables move to Neon as they are. Sign-in is Better Auth (MIT, free), a library inside the website that keeps accounts in our own database, in a separate `auth` schema with its own login that cannot open marketplace tables.
**Why not Neon's own managed sign-in:** its docs say custom token claims are not supported, and the API requires `hh_email_confirmed` and `amr`.
**What did not change:** `VtMemberTokenValidator`. The website issues ES256 tokens with the same claims, and `AUTH_ISSUER` and `AUTH_JWKS_URL` tell the API where to check them. Emailed 6 digit code, @vt.edu only, 10 minutes, three tries, stored hashed. Every other Better Auth endpoint is refused by an allowlist in `web/src/lib/auth-config.ts`.
**Accounts keep their ids** (`web/scripts/auth-db.mts users.json`), so listings and chats stay with their owners. People sign in once more after a switch.
**Still open:** photos would go to Neon's own Object Storage (`docs/hosting.md`); tested so far only against the local S3 stand-in. The limit per email address and the bot check are decision 21.

## 21. Limits on sign-in codes, and one small machine for the API
**Proposed, built 27 Dec 2026 on the local `neon-auth` branch only.**
**Codes:** at most 5 an hour to one inbox, counted in Postgres in one statement so simultaneous requests cannot slip past. `pid+anything@vt.edu` counts as `pid@vt.edu`. The limit per network address went from 5 to 20 a minute, because campus Wi-Fi can put many students behind one address.
**Bot check:** Cloudflare Turnstile runs when a student taps "Send me a code", and is checked before the limit, so a bot cannot use up someone's codes. The server refuses a pass made for another site or another action. If real email is configured without the Turnstile keys, sign-in stops instead of running unprotected.
**Email:** Brevo, or Resend if only its key is set. If the service refuses the email the student is told; before this the screen said a code was sent.
**Redis inside the API's machine:** it holds only counters and chat fan-out, so nothing is saved to disk and a restart forgets the counts. That includes the daily photo draft limits (decision 17), which protect the Gemini bill, so set a spending cap on that key too. One machine only: a second would have its own Redis, and chat between them would not be live.
**Closed by decision 22:** `pid+a@vt.edu` and `pid+b@vt.edu` could be separate accounts for one person.

## 22. Security review before launch: what changed
**Proposed, built 27 Dec 2026 on `neon-auth`.**
**One inbox, one account.** "+" addresses are refused by the website and by the API. Before this, one person with `pid+a`, `pid+b` and `pid+c` could reach "three reports" (decision 13) alone and hide any listing. Only letters, digits, dots, dashes and underscores are allowed before `@vt.edu`.
**Draft limits live in Postgres.** They protect the Gemini bill, and Redis inside a small server forgets them each time it sleeps or restarts, handing out a new daily allowance. `spend_counts` (V7) remembers. If it cannot count, it refuses. The everyday limits (messages, posts, reports) stay in Redis.
**Browser protections.** No other site can show HokieHub inside a frame, and pages carry the usual safety headers (`next.config.ts`).
**Search.** A search holding a null byte or thousands of characters is trimmed instead of reaching the database.
**Checked and left alone:** 30 wrong codes sent at once from 30 networks still count as three tries; a code works once; only the owner can change a listing; outsiders get "not found" for a chat; the live socket only delivers; photos are rebuilt without location; the website's packages have no known vulnerabilities (`pnpm audit`).
**Known and accepted:** someone who knows an address can use up its five codes an hour and block a new sign-in for that hour (the bot check makes this slow; people already signed in are not affected). A person with two real @vt.edu addresses can hold two accounts. Signing out leaves the API token valid for up to an hour. The public feed has no limit of its own.
