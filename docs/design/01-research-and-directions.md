# Design research and three directions

Date: 27 November 2026. Status: proposal for Mayank to choose. Nothing here is decided until it is recorded in `docs/decisions.md`.

How to read this: section 1 to 4 are research with sources. Section 5 is the three directions. Section 6 is the recommendation. Anything not confirmed from a primary source is marked **(unverified)**.

---

## 1. Virginia Tech visual identity

### 1.1 Colors (read from the real vt.edu stylesheet)

The brand color page ([brand.vt.edu/identity/color.html](https://brand.vt.edu/identity/color.html)) names the palette but does not print hex values in its HTML. So I downloaded the CSS that vt.edu itself ships (`/global_assets/templates/one/css/root.min.css`, fetched 27 Nov 2026) and read the custom properties. These are the values the university uses on its own site:

| Token in vt.edu CSS | Hex | Role per brand guide |
|---|---|---|
| `--vt-maroon` | `#861F41` | Chicago Maroon, primary |
| `--vt-burntOrange` | `#E5751F` | Burnt Orange, primary (large objects, headlines 24px+) |
| `--vt-impactOrange` | `#CA4F00` | Impact Orange, replaces burnt orange for digital text |
| `--vt-burntOrangeWeb` | `#C64600` | older "web use" orange, still in the CSS |
| `--vt-hokieStone` | `#75787B` | Hokie Stone, primary neutral (PMS Cool Gray 9C) |
| `--vt-white` | `#FFFFFF` | Yardline White, primary neutral |
| `--vt-grey` | `#D7D2CB` | warm stone grey (secondary) |
| `--vt-smoke` | `#E5E1E6` | secondary neutral |
| `--vt-purple` | `#642667` | Pylon Purple (name from a CALS guide, unverified on brand.vt.edu) |
| `--vt-pink` | `#CE0058` | Boundless Pink (name unverified) |
| `--vt-sunset` | `#ED8B00` | Virginia Sunset (name unverified) |
| `--vt-teal` | `#508590` | Sustainable Teal (hex from CSS, name from Pamplin/Vet Med guides) |
| `--vt-turquoise` | `#2CD5C4` | Vibrant Turquoise (name unverified) |
| `--vt-yellow` | `#F7EA48` | secondary yellow |
| `--vt-blue` | `#003C71` | secondary blue |

The same CSS also ships a ladder of shades and tints for each color (for example `--vt-grey-7t: #F3F1EF`, `--vt-burntOrangeWeb-1s: #B64700`, `--vt-burntOrangeWeb-2s: #A23F00`). I reuse some of those exact steps below so our neutrals are genuinely VT-derived.

Cross-checks:
- A 2023 Virginia Tech accessibility deck ("Color Changes and Brand Refresh 2023", [it.vt.edu PDF](https://it.vt.edu/content/dam/it_vt_edu/dcss/2023/fall/DCSS-Color-Changes-2023.pdf)) states: Brand Orange `#e5751f` for headlines 24px and large color objects; Impact Orange `#ca4f00` for all text, small orange objects, buttons with white text and outline buttons. This matches the CSS.
- Some college guides still list Burnt Orange as `#E87722` (PMS 158). That is the older print value. For screens, use `#E5751F`.
- The Corps of Cadets uses a different palette (Cadet Red `#B92332`, Cadet Gold `#EBAA2D`, Cadet Blue `#1A3E6F`) per [vtcc.vt.edu](https://vtcc.vt.edu/brand/color_typography.html). Not relevant to us except as a reminder that VT sub-brands vary.
- Third-party "team color" sites list `#630031` and `#CF4420`. Those are wrong for current brand work.

Brand rules worth knowing ([color page](https://brand.vt.edu/identity/color.html)):
- Maroon and orange may be **shaded** (darkened) but not **tinted** (lightened). Hokie Stone, Yardline White and all secondary colors may be shaded and tinted.
- Use restraint: three or four colors carry a palette, and the primary palette should appear in every sub-palette.
- Our project is unofficial and not bound by these rules, but following them is a cheap signal of craft. Every direction below avoids pale pink "maroon tints" and uses stone tints for soft surfaces instead. Direction B is the one exception noted in its section.

Contrast facts that shape every direction (computed, see section 7):
- Maroon `#861F41` on white: **9.19:1**. Safe for text and for white text on maroon buttons.
- Burnt Orange `#E5751F` on white: **3.05:1**. Fails AA for normal text. Large shapes, dots and 24px+ display only. White text on it also fails (3.05:1). Dark ink on it passes (5.64:1).
- Impact Orange `#CA4F00` on white: **4.54:1**. Just passes AA on pure white, fails on off-white (4.03:1 on `#F4F1EC`), so on warm backgrounds we shade it once more.
- Maroon on Burnt Orange: **3.02:1**. Never set one as text on the other.
- Hokie Stone `#75787B` on white: **4.44:1**. Just fails AA for body text. Use it for borders and icons, not text.

### 1.2 Typefaces

Per [brand.vt.edu/identity/typography.html](https://brand.vt.edu/identity/typography.html) and confirmed in the vt.edu CSS font stacks:
- **Acherus Grotesque**: primary sans, 14 styles, geometric. In CSS as `Acherus`. Licensed, downloadable only from the VT Brand Center for internal use. Not available to us.
- **Gineso Condensed**: headlines and callouts, 48 weights. In CSS as `gineso-condensed` (served via Adobe Fonts, judging by the name format, unverified). Not available to us.
- **Crimson Text**: serif for body and formal contexts. A Google Font (OFL). Available, but using it would make us look like a VT department page.
- **Rubik**: alternative sans. In practice it is the most used font on vt.edu (164 `font-family: rubik` rules in root.min.css vs 58 for Acherus). Google Font (OFL). Same problem: looks official.
- There is also a `VTWordMark` font in the CSS. That is the wordmark, a protected mark. Never use it.

Takeaway: we should **not** use VT's own fonts. Using Rubik or Crimson Text would read as "imitates the university" rather than "student-made with taste". Our directions borrow VT's *typographic moods* (a condensed headline face, a geometric grotesque) with different free fonts.

### 1.3 Marks: what we must not use

From [brand.vt.edu/identity/logo.html](https://brand.vt.edu/identity/logo.html), the protected marks are:
- Wordmarks: Virginia Tech®, Hokies®, Hokie™, Virginia Polytechnic Institute and State University®, HokieBird™, Fighting Gobblers™, Fightin' Gobblers™.
- The university logo (all lockups), the VT brandmark, the seal, athletic logos, HokieBird and other spirit logos, vintage logos and the official Virginia Tech tartan.
- External or unofficial users need case by case permission (vtbrand@vt.edu, licensing@vt.edu) and may not imply endorsement.
- The Pylons and the motto *Ut Prosim* in a distinct identity are "rarely permissible" and need approval from Communications and Marketing ([brand.vt.edu/architecture.html](https://brand.vt.edu/architecture.html), via search summary, not read in full). *Ut Prosim* also appears inside a registered crest mark (US Reg. 5221329, [Justia](https://trademarks.justia.com/870/65/virginia-polytechnic-institute-and-state-university-ut-87065005.html)).

So, for HokieHub:
- **Do not use**: the VT logo or brandmark, the HokieBird or any turkey mascot drawing, the VT wordmark font, the seal, athletic logos, the tartan, the motto as a logo or tagline, a drawing of the Pylons as a logo.
- **Flag for Mayank**: the product name itself contains "Hokie", which VT lists as a trademark (Hokie™). As an unpaid student portfolio project this is low risk, but a public launch could draw a licensing email. Worth a footer line ("Student project. Not affiliated with or endorsed by Virginia Tech.") and keeping the name out of any logo lockup that looks official. A name change is a product decision for Mayank, not proposed here.
- **Safe**: colors (colors are not marks on their own), photos we take ourselves of public campus spaces (unverified legally, but standard practice), generic textures and shapes inspired by places, and place names used descriptively ("pickup at the Drillfield").

---

## 2. Campus texture worth borrowing

| Source | What it really looks like | Could become | Risk |
|---|---|---|---|
| **Hokie Stone** | Dolomite (Chepultepec and Kingsport dolomite) from VT's own quarry near Blacksburg ([vt.edu Hokie Stone](https://www.vt.edu/content/vt_edu/en/about/traditions/hokie-stone.html), [Wikipedia](https://en.wikipedia.org/wiki/Hokie_Stone)). Colors range across "yellows, grays, browns, blacks, and maroons" ([VT Magazine](https://archive.vtmag.vt.edu/spring10/feature6.html)); a 1999 article names three main hues as white, pink and black; iron, clay and magnesium give gray, black, tan and pink ([13newsnow](https://13newsnow.com/article/news/va-tech-to-feature-hokie-stone-in-all-its-buildings/291-375076148)). Laid as irregular rough-cut ashlar blocks in random sizes. | A warm neutral scale (stone, tan, pinkish gray, charcoal). An **ashlar grid**: irregular rectangles as a background pattern, image mosaic or skeleton loader. Category chips cut as stone blocks. | None. It is a material, not a mark. |
| **The Drillfield** | Large oval lawn crossed by diagonal paths, the center of campus. | A map/grid language: diagonal path lines, "meet at" pins, a green used only for "meetup point" UI. Screen name: "Drillfield" for the home feed. | None as a place name used descriptively. |
| **Burruss Hall** | Collegiate Gothic, Hokie Stone, crenellated tower. | Crenellation as a subtle top edge on headers or the bottom sheet handle. | Low. Do not draw the building as a logo. |
| **The Pylons** | Eight stone pylons, each a value: Brotherhood, Honor, Leadership, Sacrifice, Service, Loyalty, Duty, Ut Prosim ([vt.edu Pylons](https://www.vt.edu/about/locations/buildings/pylon-names/pylon-gallery.html)). A war memorial. | Abstractly: tall vertical rhythm. Literally: avoid. | **High**. Memorial, and VT says identities using the Pylons need approval. Do not use as a motif or for naming. |
| **Blue Ridge / Blacksburg mountains** | Layered ridgelines going blue-gray into the distance. | Layered ridge silhouette as the empty-state art, splash, or pull-to-refresh. Depth via 3 to 4 stacked tones. | None. |
| **Gobbler / turkey culture** | "Fighting Gobblers" is a protected name; the HokieBird is a protected mark. | Only very indirect: a feather-like tick or "gobble" as playful microcopy for a sold item. Do not draw a turkey. | Medium. Easy to drift into mascot territory. Use sparingly or skip. |
| **Enter Sandman / Lane Stadium** | Since 27 Aug 2000, Metallica's song plays as the team enters; the crowd jumps hard enough that VT's seismological observatory has measured it ([hokiesports.com](https://hokiesports.com/news/2024/06/27/how-enter-sandman-became-the-most-electric-entrance-in-college-football), [Fox Sports](https://www.foxsports.com/articles/cfb/virginia-tech-sought-a-pregame-home-anthem-metallicas-enter-sandman-became-a-25year-staple)). | A **seismograph trace** line as a motif: activity spark lines, "this listing is getting a lot of views" pulse, game day banner. Ticket-stub card shapes for rides on game days. | Song and lyrics are copyrighted: never quote or play them. The seismograph idea itself is safe. |
| **Ut Prosim ("That I May Serve")** | University motto. | The *spirit* (helping each other) fits a student exchange, but do not use the phrase as a tagline or in a logo. | **High** per the architecture page. |

Best candidates for a visual system: **Hokie Stone ashlar** (unique to VT, a real material, visually rich, zero trademark risk), **Blue Ridge ridgelines** (calm depth), **seismograph trace** (energy, game day), **Drillfield paths** (wayfinding for meetups and rides).

---

## 3. Best-in-class references (read from real CSS where possible, fetched 27 Nov 2026)

| Product | What the shipped CSS shows | What makes it feel premium on a phone |
|---|---|---|
| **Airbnb** | Custom `Airbnb Cereal VF` variable font everywhere. Text `#222222` (not pure black), brand `#FF385C` used sparingly, surfaces `#F7F7F7` and `#EBEBEB`. Radii mostly 8, 12 and 16px. | One custom typeface doing everything. Soft near-black ink. Brand color only on the primary action and the heart. Big rounded photos with generous space. |
| **Vinted** | Custom `V-Inter` (an Inter variant) plus `VCHoneySemiBoldDeck` for display. Primary `rgb(0,119,130)` = `#007782`. Borders `#E1E6E6` (344 uses). Radius 6px dominant, pills at 3996px. | Calm teal primary that never fights product photos. Hairline borders, small radii, dense two-column grid. Product photos are the color. |
| **Depop** | Returned 403 to automated fetch, so not read. From memory and unverified: tight black and white UI, red `#FF2300` brand, square photo grid, bold sans. | Photos first, near-zero chrome. |
| **Partiful** | `TWK Lausanne Pan` in four weights (400 to 750), plus a custom "Partiful Janky Inter Display", `IBM Plex Mono`, `Fragment Mono`, `Manrope`, `Afacad`. Neutrals `#777772`, `#E6E6E5`, warm off-white `#FDFDFB`. | Warm grays (slightly yellow), a characterful display face, mono accents for metadata. Personality comes from type and stickers, not from color overload. |
| **Linear (marketing)** | `--font-regular: "Inter Variable"`, `--font-serif-display: "Tiempos Headline"`. Dark bg `#08090A` and `#010102`, text `#F7F8F8`, accent palette `#F79CE0`, `#55CDFF`, `#8FA4FF`. | Very dark not-black backgrounds, a serif for display drama against a precise sans, tiny muted color accents. |
| **Arc** | `Marlin Soft SQ`, `Exposure VAR`, `ABC Favorit Mono`, `Space Mono`, `Inter`. Accents `#3EB489`, `#E3AC38`, warm `#FFD1B1`, `#F9E6C0`. | Soft rounded display type, warm pastel fields, mono labels. Feels handmade. |
| **Geneva** | `Fff acidgrotesk`, `Featuredisplay web`, `Suisseintl`, `Bumblesans`. Neutrals `#606272`, `#F5F5F9`, accent lime `#D7FF1D`, orange `#FD6F01`. | Grotesk plus a high-contrast display serif, one loud accent (lime) against cool grays. |

Patterns that recur across all of them:
1. **One or two typefaces with a clear job each.** A characterful display face for headings and prices, a neutral workhorse for UI. Mono for metadata is a recurring 2025 to 2026 move (Partiful, Arc, Geneva, Linear).
2. **Near-black ink, never `#000`.** Airbnb `#222`, Linear `#08090A`.
3. **Brand color is rare.** Airbnb uses its pink on one thing per screen. Vinted's teal is the button and little else. Photos supply the color.
4. **Warm or tinted neutrals** instead of pure gray (Partiful's yellow grays, Arc's peach).
5. **Radii and borders are consistent and small-to-medium** (6 to 16px), with pills only for chips.

Fonts these sites use are mostly paid or custom (Cereal, Lausanne, Acid Grotesk, Tiempos). We match the moves, not the files.

---

## 4. Free font candidates (all confirmed on Google Fonts and in the `google/fonts` repo `ofl/` folder, so SIL Open Font License)

| Font | Why it is interesting | Used in |
|---|---|---|
| **Bricolage Grotesque** | Variable with optical size and width axes. Chunky, slightly quirky at display sizes, clean at text sizes. Gives the "custom display face" feel of Partiful and Arc for free. | A |
| **Instrument Sans** | Neutral, slightly narrow grotesque with tabular figures. Excellent small UI text. | A |
| **Big Shoulders (Display)** | Tall condensed face made for the Chicago Design System ([google/fonts description](https://raw.githubusercontent.com/google/fonts/main/ofl/bigshoulders/DESCRIPTION.en_us.html)). A nice story with *Chicago* Maroon, and it echoes VT's own condensed Gineso without copying it. Note: Google Fonts lists both "Big Shoulders" and "Big Shoulders Display"; the family was being merged (unverified which name is current, both URLs respond). | B |
| **Archivo** | Grotesque with a width axis (62 to 125), so one family covers condensed labels and normal body. | B |
| **Geist** and **Geist Mono** | Vercel's open fonts. Precise, modern, very legible at 13 to 15px, mono pairs perfectly. | C |
| Alternatives | Fraunces (soft serif display), Instrument Serif (editorial accent), Space Grotesk (overused, avoid). Fontshare fonts like Satoshi or General Sans use the ITF Free Font License, not OFL (license terms not verified here), so I left them out. | |

---

## 5. Three directions

All three share: 390px phone frame, 16px side gutters (358px content width), two-column listing grid with 12px gap (173px cards), bottom tab bar with 4 tabs (Feed, Search, Post, Inbox) plus profile in the header, 44px minimum touch targets, no VT marks.

### Direction A: "Ashlar" (Hokie Stone)

**Thesis:** HokieHub is built from campus itself: warm stone, maroon ink, orange only where you act.

**Optimises for:** trust and warmth (subleases and rides involve strangers), photos looking good, and being unmistakably Blacksburg without a single logo. The craft story for a resume: a generated ashlar pattern that is unique per user and per listing.

**Trades away:** some "night out" energy. It is calm and daytime. Risk of looking "beige" if the maroon is too timid.

**Type:** Bricolage Grotesque (display: screen titles at 28 to 32px, prices at 17px semibold, opsz on) + Instrument Sans (UI and body 15px, metadata 13px, tabular numbers for prices and dates).

**Tokens:**

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#F4F1EC` | page, warm stone paper |
| `--surface` | `#FFFFFF` | cards, sheets |
| `--stone-50` | `#F3F1EF` | chips, input fill (vt-grey-7t) |
| `--stone-200` | `#E4DED5` | dividers on bg, skeletons |
| `--stone-300` | `#D7D2CB` | ashlar block fill (vt-grey) |
| `--stone-pink` | `#C9AFA6` | ashlar accent block (the pink in Hokie Stone) |
| `--stone-500` | `#75787B` | icons, borders only (Hokie Stone) |
| `--ink` | `#1F1A1C` | main text, warm near-black |
| `--ink-muted` | `#565451` | secondary text (vt-grey-6s) |
| `--maroon` | `#861F41` | primary buttons, active tab, links, prices |
| `--maroon-deep` | `#5E1530` | pressed state, header block |
| `--orange` | `#E5751F` | large shapes only: "Post" button fill with dark ink, new badge dots, the one hero stripe |
| `--orange-text` | `#B64700` | orange text on stone bg (shade of Impact Orange) |

How maroon and orange are used: maroon is the voice (anything you read as "HokieHub" or tap to commit). Orange is the spark, appearing at most once per screen, on the Post action and on "new" markers. Never orange text under 24px except `--orange-text`.

**Texture and shape:**
- Ashlar pattern: an SVG of irregular rectangles in `--stone-200/300/pink`, generated from a seed (listing id or user id). Used as the listing placeholder before the photo loads, as profile cover, and as the empty state.
- Radii: 14px cards, 10px inputs, pill chips. Cards have a 1px `--stone-200` border, no shadow, so they sit like cut stone.
- Skeleton loaders are stone blocks, not gray bars.
- Ridgeline illustration (3 tones of stone) for "nothing here yet".

**Listing card (173px wide):**
- Photo 173 x 216 (4:5), 14px radius top, ashlar placeholder until loaded.
- Below, 10px padding: price in Bricolage 17px `--maroon` ("$40"), title in Instrument Sans 14px `--ink` two lines max, then a meta line 12px `--ink-muted`: "Ambler Johnston · 2h" (with a middle dot, no dashes).
- Type tag top-left on the photo: small white pill "Sublease" or "Ride" in 12px ink. Save heart top-right.

**Home feed:**
- Header: 56px, `--bg`, "HokieHub" set in Bricolage 22px maroon (wordmark is our own type, no VT logo), avatar on the right.
- Segmented control under it: Items, Subleases, Rides. Active segment is a maroon pill with white text (9.19:1).
- A single "This week" strip: horizontally scrolling stone-block cards for rides leaving soon (time in tabular numbers).
- Then the two-column grid. Bottom tab bar on `--surface` with a centered orange "Post" circle (ink plus icon, 5.64:1).

### Direction B: "Sandman" (game night)

**Thesis:** HokieHub feels like Lane Stadium after dark: loud condensed type, maroon fields, orange that glows.

**Optimises for:** energy and memorability. Screenshots that stop a recruiter scrolling. Great for rides on game weekends and for a strong demo video.

**Trades away:** calm and trust for subleases (dark, loud UIs can feel less safe for "send a stranger a deposit" moments), daylight readability outdoors, and photo neutrality (dark backgrounds change how product photos read). Harder to keep from feeling like an athletics fan app, which edges toward VT Athletics territory.

**Type:** Big Shoulders Display (titles 34px uppercase, tracking +2%; prices 20px bold) + Archivo (body 15px at width 100; labels 12px at width 75 uppercase for a condensed scoreboard feel).

**Tokens (dark first):**

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#140F11` | page, maroon-tinted black |
| `--surface` | `#221A1D` | cards |
| `--surface-2` | `#2E2427` | sheets, inputs |
| `--ink` | `#F7F2EE` | main text |
| `--ink-muted` | `#B5AAA6` | secondary text |
| `--maroon` | `#861F41` | big fields: header band, primary button fill, selected chip fill |
| `--maroon-deep` | `#5E1530` | gradients into the band |
| `--orange` | `#E5751F` | accent text and icons on dark, live indicators, seismograph line |
| `--yellow` | `#F7EA48` | one-off "game day" highlight only (VT secondary yellow), ink text on it |

How maroon and orange are used: on a dark ground maroon cannot be text (2.07:1 on `--bg`, fails) so maroon becomes **fields and fills** with light text on top (8.26:1). Orange becomes the **text accent** because it reads well on dark (6.23:1). This inverts the usual roles, which is the point of the direction. The brand guide forbids tinting maroon, so there is no "light maroon" text color; that is a deliberate constraint, not an oversight.

**Texture and shape:**
- Seismograph trace: a thin orange polyline under section headers, and as a live "activity" sparkline on popular listings. Spikes on game days.
- Ticket-stub cards for rides: perforated edge (CSS mask with half circles), departure time big in Big Shoulders.
- Radii: 6px. Hard edges, scoreboard feel. Diagonal 12 degree cut on the header band (echoes the brand's diagonal shapes seen in VT decks, without copying any mark).

**Listing card (173px wide):**
- Photo 173 x 173 square, 6px radius, a 2px orange underline if the item is new.
- Price in Big Shoulders 20px `--ink`, title Archivo 14px, meta in Archivo condensed 11px uppercase `--ink-muted`: "PRITCHARD · 2H".
- Rides use the ticket stub instead: "SAT 7:30 AM", "BLACKSBURG to DC", seats left in orange.

**Home feed:**
- A 120px maroon header band with a diagonal bottom edge, "TONIGHT ON HOKIEHUB" in Big Shoulders, and a seismograph line running through it.
- Category chips in condensed uppercase.
- Grid on `--bg`. Tab bar `--surface` with orange active icon.
- Needs a light theme too for daytime, which doubles token work.

### Direction C: "Drillfield" (wayfinding)

**Thesis:** HokieHub is a calm, precise utility: a campus map for stuff, where every listing answers "what, how much, where, when".

**Optimises for:** speed, scanning and trust. The cleanest for rides and subleases where dates, distances and prices matter. Closest to Linear and Vinted craft. Easiest to make accessible and to keep consistent.

**Trades away:** distinctiveness. Without care it reads as "nice Tailwind app". The VT feeling rests on small details (maroon, paths, green meetup pins), which a recruiter may not notice.

**Type:** Geist (UI and headings; titles 24px semibold, tight tracking -1%) + Geist Mono (prices, times, distances, seat counts at 13px; gives a precise, instrument feel).

**Tokens:**

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#FAFAF9` | page |
| `--surface` | `#FFFFFF` | cards |
| `--stone-50` | `#F3F1EF` | chips, input fill (vt-grey-7t) |
| `--line` | `#E6E6E3` | hairlines |
| `--ink` | `#111113` | main text |
| `--ink-muted` | `#5C5F66` | secondary text |
| `--maroon` | `#861F41` | primary button, active states, brand word |
| `--orange-text` | `#A23F00` | time-sensitive text ("leaves in 40 min"), on white or stone (vt burntOrangeWeb-2s) |
| `--orange` | `#E5751F` | small status dots and the live map pulse only, never text |
| `--field` | `#3F6B3A` | meetup point pins and "pickup at" labels (Drillfield grass, not a VT color) |
| `--stone-500` | `#75787B` | icons, map paths |

How maroon and orange are used: maroon is the single action color, as in Airbnb's discipline. Orange means **time**: departing soon, ending soon, just posted. Green means **place**. Color carries meaning instead of decoration.

**Texture and shape:**
- Diagonal path lines (the Drillfield crossing paths) as a faint 1px `--line` pattern behind the header and in empty states.
- Meetup pins: a small rounded square with a dot, green, used in listing detail and ride cards.
- Radii: 12px cards, 8px inputs, pill chips. Hairline borders, no shadows except the bottom sheet.

**Listing card (173px wide):**
- Photo 173 x 173, 12px radius.
- Title Geist 14px medium two lines, price in Geist Mono 14px maroon, then a mono meta row 12px: "0.4 mi · 2h". For rides: "SAT 07:30 → DC" style line rendered with an arrow icon (not an em dash), seats in orange-text if 1 left.

**Home feed:**
- Header: "HokieHub" in Geist 18px semibold, search field below it (always visible, 44px, `--stone-50` fill).
- Filter chips: Items, Subleases, Rides, Free.
- A "Leaving soon" list of rides as full-width rows (time in mono, orange-text if under 2 hours), then the grid.
- Tab bar with maroon active state.

---

## 6. Recommendation: Direction A, "Ashlar"

Why:
1. **Most distinctive without risk.** Hokie Stone is the one thing that is unmistakably Virginia Tech, is not a trademark, and no other campus marketplace can use. A generated ashlar pattern is a recognizable signature, and it replaces the generic gray skeleton that makes apps look templated.
2. **Right tone for the product.** Two of the three use cases (subleases, rides) put strangers in a room or car together. Warm light UI reads as trustworthy and outdoors-legible. B's energy suits game days, not lease deposits.
3. **Lets photos lead.** Like Airbnb and Vinted, the UI stays quiet and maroon is reserved, so listing photos supply color.
4. **Best resume story.** "Seeded SVG ashlar generator, VT-derived token ladder pulled from the university's own CSS, every pair AA checked by a script in CI" is a concrete, explainable piece of craft.
5. **Steal the best of the others:** borrow C's rule that orange means time (A's `--orange-text` for "leaves in 40 min"), and B's seismograph line as a single game-day banner that appears only on home-game weekends.

What could go wrong: too beige if maroon is under-used (fix: maroon header word, maroon prices, maroon active pill on every screen); Bricolage at small sizes looks quirky (fix: only use it 17px and up); the ashlar pattern can get busy behind text (fix: never put text on it, only behind photos and in empty states).

Recommended tokens (A), for `web/app/globals.css` under Tailwind v4 `@theme` when we build:

```css
@theme {
  --color-bg: #F4F1EC;
  --color-surface: #FFFFFF;
  --color-stone-50: #F3F1EF;
  --color-stone-200: #E4DED5;
  --color-stone-300: #D7D2CB;
  --color-stone-pink: #C9AFA6;
  --color-stone-500: #75787B;
  --color-ink: #1F1A1C;
  --color-ink-muted: #565451;
  --color-maroon: #861F41;
  --color-maroon-deep: #5E1530;
  --color-orange: #E5751F;
  --color-orange-text: #B64700;
  --font-display: "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif;
  --font-sans: "Instrument Sans", ui-sans-serif, system-ui, sans-serif;
  --radius-card: 14px;
}
```

Dark mode for A is not designed yet. It should be a deliberate follow-up (stone charcoal surfaces, orange as text accent as in B), not an automatic inversion.

Decisions for Mayank:
- Pick A, B or C (or A with the two borrowed rules).
- Confirm the name "HokieHub" given "Hokie" is a listed VT trademark, and add a "not affiliated" footer line.

---

## 7. Contrast checks (WCAG 2.x relative luminance, computed with a Node script on 27 Nov 2026)

AA needs 4.5:1 for normal text and 3:1 for large text (24px, or 18.66px bold) and UI parts.

**Direction A**

| Pair | Ratio | Result |
|---|---|---|
| ink `#1F1A1C` on bg `#F4F1EC` | 15.24 | AAA |
| ink on surface `#FFFFFF` | 17.17 | AAA |
| ink-muted `#565451` on bg | 6.70 | AA |
| ink-muted on surface | 7.55 | AAA |
| maroon `#861F41` on bg | 8.15 | AAA |
| white on maroon | 9.19 | AAA |
| white on maroon-deep `#5E1530` | 12.92 | AAA |
| orange-text `#B64700` on bg | 4.79 | AA |
| orange-text on surface | 5.40 | AA |
| ink on orange `#E5751F` (Post button) | 5.64 | AA |
| ink on stone-200 `#E4DED5` | 12.85 | AAA |
| ink on stone-300 `#D7D2CB` | 11.43 | AAA |
| maroon on stone-200 | 6.87 | AA |
| Rejected: Impact Orange `#CA4F00` on bg | 4.03 | fails normal text, so shaded to `#B64700` |
| Rejected: white on orange `#E5751F` | 3.05 | large/UI only, so Post button uses dark ink |
| Rejected: stone-500 `#75787B` text on white | 4.44 | icons and borders only |

**Direction B**

| Pair | Ratio | Result |
|---|---|---|
| ink `#F7F2EE` on bg `#140F11` | 17.08 | AAA |
| ink on surface `#221A1D` | 15.31 | AAA |
| ink on surface-2 `#2E2427` | 13.51 | AAA |
| ink-muted `#B5AAA6` on bg | 8.38 | AAA |
| ink-muted on surface | 7.51 | AAA |
| ink-muted on surface-2 | 6.63 | AA |
| orange `#E5751F` on bg | 6.23 | AA |
| orange on surface | 5.59 | AA |
| orange on surface-2 | 4.93 | AA |
| ink on maroon `#861F41` | 8.26 | AAA |
| ink on maroon-deep `#5E1530` | 11.62 | AAA |
| bg ink on yellow `#F7EA48` | 15.20 | AAA |
| Rejected: maroon on bg | 2.07 | fails, so maroon is never text in B |

**Direction C**

| Pair | Ratio | Result |
|---|---|---|
| ink `#111113` on bg `#FAFAF9` | 18.06 | AAA |
| ink on surface | 18.86 | AAA |
| ink on stone-50 `#F3F1EF` | 16.74 | AAA |
| ink-muted `#5C5F66` on bg | 6.12 | AA |
| ink-muted on surface | 6.40 | AA |
| ink-muted on stone-50 | 5.68 | AA |
| maroon on surface | 9.19 | AAA |
| maroon on bg | 8.80 | AAA |
| maroon on stone-50 | 8.15 | AAA |
| white on maroon | 9.19 | AAA |
| orange-text `#A23F00` on surface | 6.47 | AA |
| orange-text on stone-50 | 5.74 | AA |
| field `#3F6B3A` on surface | 6.22 | AA |
| field on bg | 5.96 | AA |
| white on field | 6.22 | AA |
| Rejected: Impact Orange `#CA4F00` on a pale orange tint `#FCEEE3` | 3.99 | fails, and tinting orange breaks the brand rule anyway |

**VT reference values**

| Pair | Ratio |
|---|---|
| Burnt Orange `#E5751F` on white | 3.05 (large/UI only) |
| Impact Orange `#CA4F00` on white | 4.54 (AA, barely) |
| Burnt Orange Web `#C64600` on white | 4.91 (AA) |
| Maroon `#861F41` on white | 9.19 (AAA) |
| Hokie Stone `#75787B` on white | 4.44 (fails normal text) |
| Maroon on Burnt Orange | 3.02 (never pair as text) |

---

## 8. What is unverified

- Names of the secondary colors (Pylon Purple, Boundless Pink, Virginia Sunset, Vibrant Turquoise) come from college-level guides and search summaries, not brand.vt.edu itself. The hex values are verified from vt.edu's CSS.
- That Gineso is served through Adobe Fonts (inferred from the `gineso-condensed` naming).
- The architecture page wording on Pylons and *Ut Prosim* came through a search summary; I did not read that page in full.
- Depop's styling (blocked fetch).
- Whether "Big Shoulders" or "Big Shoulders Display" is the current Google Fonts family name.
- Fontshare's ITF Free Font License terms.
- Legal position of the "HokieHub" name. This is a note, not legal advice.
