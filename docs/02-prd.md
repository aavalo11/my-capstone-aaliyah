# Crossfade — Product Requirements

**Status:** v1 for CP-M2 · living spec, revised as the build proceeds
**Last updated:** 2026-12-11 (§12 added: what building changed, ADR 0012–0041; §7 rows that were later built are marked)
**Owner:** A. Avalo
**Builds from:** `01-concept-brief.md` (problem, job) · `backlog.md` (stories S1–S11,
MoSCoW, MVP slice) · `research/interview-01.md` (W01) · `decisions/0002–0006`

This document decides what v1 is. Where it changes the backlog, §11 lists the change so
the two stay in sync. If code and this document disagree, one of them gets a commit.

---

## 1. Problem

I'm on Apple Music. Most of the people I trade music with are on Spotify. When someone
says "send me that playlist," I send a screenshot of the track list or a few single-song
links, and the friend either retypes it or, more often, never listens. The playlist
doesn't actually get shared.

**The job:** when my friend and I are on different services, I send one link and they can
press play on the playlist in the app they already use.

## 2. Users

| | Who | Has | Won't tolerate |
|---|---|---|---|
| **Sender** | Me (the only sender in v1) | iPhone, Apple Music, a playlist already shared by link | Anything slower than sending a screenshot |
| **Recipient** | A friend on Spotify, Free or Premium, often on a family plan | iPhone or Android, Spotify app installed | Logging in to a stranger's site; a stranger's playlist written into their library |

## 3. Evidence status (read this before the requirements)

- **W01 did not support this product.** He said cross-service sharing would be "nice,"
  then said he "doesn't mind not being able to work with other music services." His
  real pain was downloading (4 unprompted mentions), which this product doesn't address
  (ADR 0003).
- **The bridge stories (S7, S8) are still founder-sourced.** W02 and W03 are not
  recorded yet (`research/interview-02.md` is empty).
- **ADR 0003 set the go/no-go point "before the PRD is due." That deadline was missed.**
  New deadline: **Sun Oct 4**, so the answer arrives a week before the architecture doc
  (Oct 11). Rule unchanged: if W02 and W03 both lead with downloading rather than
  sharing, the capstone moves to J1 and this PRD gets rewritten.

This PRD is written so that the first week of building also tests the premise: the
match-rate benchmark (§8) answers the concept brief's biggest unknown with numbers.

## 4. What v1 is

> **Paste an Apple Music playlist link. Get a Crossfade link. Your friend opens it,
> sees exactly what matched, taps "Play in Spotify," and hears it. Nobody logs in.**

The flow, end to end:

1. I share a playlist in Apple Music (Share → Copy Link) and paste the link into
   Crossfade on my phone, signed in with Google (ADR 0019).
2. Crossfade reads the tracks, finds each one on Spotify, and builds a public Spotify
   playlist **on Crossfade's own Spotify account**.
3. I see `Matched 23 of 25`, with the two misses listed by name, and a Copy Link button.
4. I text the link. My friend opens it and sees the same report and a
   **Play in Spotify** button.
5. The button opens the playlist in their Spotify app. They press play. Audio comes out.
6. Nothing was added to their library, because Crossfade never had access to it.

## 5. Decisions

Each of these could have gone the other way. They're decided here so the build doesn't
re-decide them.

| # | Decision | Why | Rejected alternative |
|---|---|---|---|
| D1 | **Nobody connects an account in v1.** The sender pastes a link. The rebuilt playlist lives on a Crossfade-owned Spotify account. | Removes both OAuth flows. The recipient can't be written to (S8 holds by design), and family-plan recipients have nothing to authorize (S6 holds by design). See ADR 0006. | Recipient OAuth + create in their library. Since Mar 2026, Spotify dev mode allows only **5 allowlisted users**, and extended quota needs 250k MAU. So recipient login caps the product at 5 hand-registered friends. It would also break S8 and ask a friend to log in to a stranger's site. |
| D2 | **Apple Music → Spotify only.** | ADR 0002. | Both directions: double the work, no extra demo value. |
| D3 | **Match by ISRC first, then a strict metadata rule, and nothing else.** No fuzzy scores, no "best guess." The share page has no ISRCs (ADR 0012), so in v1 every track uses the strict rule. | ISRC identifies a specific recording. Anything looser is exactly how a sped-up or karaoke version gets in. | Scored fuzzy matching: better recall, and it silently substitutes recordings. |
| D4 | **Unmatched tracks are left out of the Spotify playlist and shown on the Crossfade page in their original position.** | A Spotify playlist can't hold a placeholder. The Crossfade page is where the honest report lives. | Substituting the closest search result: the lie this product exists to avoid. |
| D5 | **US storefront and US Spotify market only.** | One region to test. "Not available" then means one thing. | Detecting the recipient's region: needs recipient data I've chosen not to collect. |
| D6 | **1–100 tracks per playlist.** | One page of Apple's API and one Spotify add-items call. Covers every playlist I actually send. | Unlimited: pagination and partial-failure handling for a case I don't have. |
| D7 | **Senders sign in with Google; anyone can.** *(Was one passcode, until ADR 0019, 2026-11-12.)* | 10 links a day per account stops strangers from filling Crossfade's Spotify account. | One shared passcode, which anyone holding it could use up. |
| D8 | **Target device is an iPhone browser at 390 px wide**, including the browser that opens from Messages. Other browsers are best effort. | That's where the link gets opened. | Desktop-first. |

## 6. Requirements

Acceptance criteria are Given / When / Then. A requirement is done when every AC passes
as written. Where an AC names exact text, that text is the requirement.

### R1 — Create a link (sender) · from S7

*Changed 2026-11-19 (ADR 0029):* **Create link** now matches first and shows the report with
**Create playlist** at the top. The sender can remove songs or add some by searching
Spotify before tapping it. Nothing reaches Spotify until then. A draft lasts an hour.

**The page.** Signed out, Create shows **Sign in with Google** in place of the form
(ADR 0019). Signed in, it's one form with two fields, **Playlist name** and **Apple Music
link**, and a **Create link** button. That's the empty state. Nothing is remembered
between visits, though the browser may autofill.

**What counts as a valid link.** `http` or `https`, host `music.apple.com`, path
`/us/playlist/<any-slug>/<id>`, where `<id>` starts with `pl.`. That covers both user
playlists (`pl.u-…`) and Apple's editorial ones. A trailing slash and any query string
(`?l=en`, `?ls`) are ignored.

**Check order.** On submit, these run in order, and the first one that fails shows its
message: (1) signed in, (2) link format, (3) 10 links a day for this account, (4) rate
limit (R6). Then Crossfade calls Apple.

- **Given** I'm signed in and paste a valid link to a playlist with 1–100 items,
  **when** I tap **Create link**, **then** I see the match report (R3) and a link of the
  form `https://<host>/p/<code>`, shown as selectable text, with a **Copy link** button.
- **Given** a 25-track playlist, **when** I tap **Create link**, **then** the link
  appears within 15 seconds. A progress line appears within 2 seconds of the tap. It
  reads `Reading playlist…` until Apple responds, then `Matching K of N…`, and K goes up
  as each track finishes.
- While a build is running, **Create link** is disabled.
- Tapping **Copy link** copies the link, and the button reads `Copied` for 2 seconds. If
  the browser blocks the clipboard, the link is still selectable text.
- `<code>` is 10 random URL-safe characters. It can't be guessed and isn't derived from
  the playlist.
- Submitting the same link twice creates two separate links and two separate Spotify
  playlists. v1 doesn't de-duplicate.
- **Negative — Given** I'm signed out, or my sign-in has expired, **when** I submit,
  **then** I see **Sign in with Google** and no Apple or Spotify call is made.
- **Negative — Given** I've made 10 links today, **when** I submit, **then** I see
  `You've made 10 links today. You can make more tomorrow.` and nothing is built.
- **Negative — Given** an empty link, or a link that isn't a valid link as defined above
  (a Spotify link, an Apple Music album link), **when** I submit, **then** I see
  `That isn't an Apple Music playlist link.` and nothing is created.
- **Negative — Given** a valid-looking link from a storefront other than `/us/`, **when**
  I submit, **then** I see `Crossfade only handles US Apple Music links.` and nothing is
  created.
- **Negative — Given** Apple answers "not found" (private, deleted, or a mistyped id),
  **when** I submit, **then** I see
  `Apple Music wouldn't share this playlist. Check that it's shared by link.` and
  nothing is created.
- **Negative — Given** a playlist with 0 items, **then** `This playlist is empty.` **Given**
  more than 100, **then** `This playlist has more than 100 tracks. Crossfade handles up
  to 100.` In both cases nothing is created.
- **Negative — Given** zero tracks match, **when** matching finishes, **then** I see the
  report with every track listed as unmatched, **no Spotify playlist is created, and no
  link is issued.**
- **Negative — Given** a failure partway through, **when** the build stops, **then** no
  link is issued, and I see
  `Something failed on <Apple Music|Spotify|Crossfade>'s side. Nothing was sent. Try again.`
  The service named is the one that failed: Apple or Spotify for an error, timeout, or
  rate-limit response from them, and Crossfade for anything else.
  - Any Spotify playlist already created for this attempt is removed. That means
    unfollowed, which is Spotify's only form of delete. If the removal also fails, its
    Spotify id is logged for manual cleanup, and the sender still sees the same message.
  - Before counting as a failure, a call that times out or gets a rate-limit response is
    retried once, if the 15-second budget allows.

### R2 — Match each track · from S7, CB-01

**N counts every item in the Apple playlist.** That includes music videos and items
Apple no longer has in its catalog. Those are always `unmatched` and count toward the
100 limit.

Run for every item, in source order. The first rule that produces a result wins.

1. **Exact.** If the source track has an ISRC, search Spotify for `isrc:<ISRC>` with
   `market=US`. If any results come back, take the first result. Tier = `exact`.
   *In v1 this never fires:* the share page has no ISRCs (ADR 0012).
2. **Close.** If there's no ISRC, **or** the ISRC search returned nothing, search Spotify
   for `track:"<title>" artist:"<primary artist>"` with `market=US`. Of the first 10
   results, keep every one where **all** of these hold, then take the one whose duration
   is closest to the source's. A tie goes to the earlier result (ADR 0024):
   - the normalized titles are equal. Normalization (below) is applied to both sides.
   - the primary artist equals, case-insensitively, one of the candidate's artist names
   - the durations differ by at most 3,000 ms, inclusive
   - the explicit flags are equal. A source track is explicit only if the share page's
     `showExplicitBadge` is `true`. `false` and a missing flag both count as not
     explicit.

   Tier = `close`.
3. **Otherwise** the track is `unmatched`. No other rule and no manual override exists
   in v1.

**Primary artist:** the first entry in the track's `subtitleLinks` on the share page, so
`DJ Snake` for `DJ Snake & AlunaGeorge`. If that's missing, use the full `artistName`
string unchanged. Don't try to split it.

**Title normalization:** first convert to Unicode NFC, so an `é` stored as `e` plus an
accent mark becomes the single letter `é`. Then lowercase, and turn every whitespace
character (tab, no-break space) into a plain space. Remove any feature segment: a
parenthesized or bracketed segment, or a ` - ` suffix, whose first word is exactly `feat`,
`feat.`, `ft`, `ft.`, or `with`. So `(With You)` is removed, but `(Without You)` isn't.
Remove every character that isn't a letter or digit in any script, or a space, so `é`,
`ñ`, and non-Latin titles survive. Collapse runs of spaces and trim. **Don't remove words
like `remix`, `live`, `acoustic`, `sped up`, `remaster`, or `version`.** Those words are
what keep the wrong recording out.

The artist check also converts both names to NFC before comparing them case-insensitively.

*Changed 2026-11-05:* NFC and the whitespace rule were added while building
`create-link/match.ts`. Without NFC, the step that removes non-letters would strip the
accent mark from a decomposed `é` and leave `e`, so the same title could fail to match
itself. Without the whitespace rule, a no-break space would be removed and two words
would run together. Neither change loosens the rule: both make two spellings of the same
title equal, and no different words are treated as the same.

*Changed 2026-11-19 (ADR 0024):* step 2 took the first passing result, so Apple's solo
*expectations* matched the *feat. Chappell Roan* version (1,977 ms off) ahead of a 0 ms solo
copy. The closest passing length now wins. No check is loosened.

- **Given** two passing candidates, a feature version 1,977 ms off listed first and a solo
  version 0 ms off listed second, **when** it's matched, **then** the solo version is taken.
- **Negative — Given** a studio track whose only Spotify title match is a `(Live)` or
  `(Sped Up)` version, **when** it's matched, **then** it's `unmatched`, because the
  normalized titles differ.
- **Negative — Given** a clean source track and an explicit Spotify candidate with the
  same title, artist, and length, **when** it's matched, **then** it's `unmatched`.

### R3 — Match report · from S7 AC 3–4

Shown to the sender after creating a link, and to the recipient on the link page. The
content is identical for both.

- The headline reads `Matched X of N`, where X counts `exact` and `close` tracks.
- Every source track is listed once, in source position, with title and artist.
  - `exact` tracks show normally.
  - `close` tracks show normally too. When Spotify's title isn't character-for-character
    the Apple title, the Spotify title and all its artists, comma-separated, appear beneath
    with no label, so a reader can spot a wrong one. *Changed 2026-11-05 (ADR 0016):* this
    used to be a `Close match` label on every `close` track, which in v1 is every match.
  - `unmatched` tracks are greyed, with the text `Not found on Spotify (US)`. If Spotify
    has a near version (same primary artist, normalized title equal or followed by more
    words, closest length of the first 10 results), a link beneath reads `Spotify has a
    different version: <title> · <artists>` and opens that track. It isn't in the
    playlist and doesn't count toward X. *Added 2026-11-19 (ADR 0026).*
  - Each row shows the song's cover and length, and the page opens with the playlist's
    cover, `Playlist transferred with Crossfade`, and `Made by <owner> on Apple Music`
    when Apple names an owner. *Added 2026-11-19 (ADR 0025).*
- **Negative — Given** 3 of 50 tracks unmatched, **when** the recipient views the page,
  **then** all 50 rows are present. None is dropped and none is shown as playable.

### R4 — The rebuilt Spotify playlist · from S7, S11 AC 1

*Changed 2026-11-19 (ADR 0029):* the sender can remove songs, or search and add songs,
before the playlist is made. It's made from what's left, kept matches first in source order,
then added songs in the order added. Its name is the sender's name for the link.

- It's created on the Crossfade Spotify account and is public.
- Its name is the sender's name for the link, or, if that's blank, the Apple Music
  playlist name exactly, cut to 100 characters, or `Untitled playlist` if Apple's name is
  empty.
- Its description reads `Rebuilt from Apple Music by Crossfade. X of N tracks
  matched.`
- It contains the `exact` and `close` tracks in source order, **duplicates included**.
  Unmatched tracks are left out, and the other tracks keep their order.
- The sender can edit it after the link is issued: remove songs, or search and add some. The
  link's code stays the same, so a friend sees the new list (ADR 0032). Deleting a link still
  leaves the playlist on Crossfade's account (ADR 0031).

### R5 — Open a link (recipient) · from S7 AC 2, S8

- **Given** a valid link, **when** it opens on an iPhone, **then** the page shows the
  playlist name, the report (R3), and one primary button, **Play in Spotify**, linking to
  `https://open.spotify.com/playlist/<id>`.
- **Given** the Spotify app is installed, **when** the recipient taps
  **Play in Spotify** and then play in Spotify, **then** audio plays. That's 3 taps on
  screens Crossfade controls or Spotify's play button: the link, the button, play. Taps
  on Spotify's own "open in app" prompts don't count against this.
- **Android and other browsers:** the page renders and the button links correctly. No
  other behavior is guaranteed (D8).
- **No Spotify app:** the button still goes to `open.spotify.com`. What happens after
  that is up to Spotify, and it isn't tested.
- **A playlist removed on Spotify's side:** v1 doesn't check. The page still renders,
  and the button lands on Spotify's own "not found." This is an accepted gap, since v1
  never deletes (R4).
- The recipient is never asked to log in, enter anything, or allow anything on the
  Crossfade page.
- **Given** the recipient played the playlist and closed Spotify, **when** they open
  their library, **then** no new playlist is in it. (This holds by design, because
  Crossfade has no access to the recipient's account.)
- **Negative — Given** a `/p/<code>` that doesn't exist, **when** it opens, **then** the
  page reads `This Crossfade link doesn't exist.`, not a blank page or a stack trace.

### R6 — Guardrails

- Senders sign in with Google through Supabase Auth (ADR 0019). Each Create link
  submission carries the sender's Supabase access token, which `create-link` checks
  before anything else and never logs. Each account can make 10 links a day.
- Spotify credentials (client secret, the Crossfade account's refresh token) live only
  on the server. There are no Apple credentials (ADR 0012).
- **Rate limit:** at most 20 builds per rolling hour, in total. A build counts once it
  passes the sign-in and format checks and reaches Apple, whether or not it succeeds.
  Past the limit, the sender sees `Crossfade is rate-limited. Try again in N minutes.`,
  where N is rounded up with a minimum of 1, and no API calls are made.
- Stored per link: code, source URL, playlist name, Spotify playlist id, per-track
  source title/artist/ISRC (always empty in v1, ADR 0012), match tier, Spotify track id, and creation time. **Nothing
  about the recipient is stored.** No cookies on any page, and no analytics.

## 7. Out of scope

Not in v1. The reasons are why each one is out, not just what.

| Out | Why |
|---|---|
| Spotify → Apple Music | D2. Revisit only if W02/W03 are mostly Apple users. **Built anyway, 2026-12-02, as a founder request with no evidence (ADR 0038, §12).** W02 was a Spotify user; W03 was dropped. |
| Sender connects Apple Music; private or library-only playlists | D1. A shared link is the input. |
| Recipient connects Spotify; "Save to my library" | D1. They can follow the playlist in Spotify themselves, and that's Spotify's feature, not mine. |
| Fixing a bad match; remembered corrections (S9) | SHOULD. D3 keeps bad matches rare and R3 makes them visible. |
| Segue warnings (S11 AC 2–3) | SHOULD. Plain order is kept (R4), but Free recipients may hit on-demand limits anyway (§9 K4). |
| Collaborative playlists (S10) | Unevidenced. W01 contradicted it. |
| Offline/downloads, size estimates, DJ offline sets (S1, S2, S4) | Real evidence, wrong job (ADR 0003). |
| Buy links (S5), DJ CSV export (S3) | COULD. S3's evidence was withdrawn (ADR 0004). |
| Other regions, sender accounts, history, deleting old playlists, analytics | Nothing in the demo needs them. **Later built:** sender accounts (Google sign-in, ADR 0019) and deleting a link with its playlist (ADR 0031, 0040). Still out: other regions, listening history, analytics. |
| **Never:** moving audio, controlling crossfade/transitions, synced cross-service playback | Hard constraints in `CLAUDE.md`: DRM, no API, no API. |

## 8. How I'll know it works

1. **The demo test.** The six-shot screen recording in `backlog.md` §5, updated to the
   §4 flow (no connect steps), with a real 25-track playlist and a friend's real phone.
   It passes if audio plays at shot 5 and the library is unchanged at shot 6.
2. **Match-rate benchmark, which answers CB-01.** I run 5 of my own Apple Music
   playlists (at least 150 tracks total) through R2 and check every `close` match by
   hand, along with a sample of 20 `exact` matches (ISRCs can be wrong too). In v1
   there are no `exact` matches (ADR 0012), so every match gets checked by hand. I record
   exact / close / unmatched counts and every wrong match in
   `docs/research/match-benchmark.md`.
   - **Target:** matched ≥ 90%, and wrong matches ≤ 2% of all tracks. A "wrong match"
     is a different song, or a live, sped-up, karaoke, or remix version of a studio
     original.
   - **Below 80% matched, or above 5% wrong:** the concept brief's biggest unknown came
     true. That gets an ADR and a decision about whether S9 moves into MUST, before any
     UI polish.
3. **Evidence.** W02 and W03 are recorded in `docs/research/` by Oct 4 (§3).

## 9. Risks, and what I'll check first

These get checked with throwaway API calls, not app code in `src/`, **by Fri Oct 9**,
so the architecture doc (Oct 11) is built on facts.

**Sequencing.** No code goes in `src/` before Week 9, whatever happens. By then, the
Oct 4 go/no-go (§3) and K1–K3 have decided the path, and the build follows that path
only. If K3 fails, D1, R4, and R5 get rewritten in this document *before* Week 9, not
patched during it. If K2 isn't resolved by Oct 9, that's a repoint decision, not a
reason to build against fake Apple data.

| # | Risk | Check | If it fails |
|---|---|---|---|
| K1 | Apple's API won't return a user-shared `pl.u-` playlist's tracks and ISRCs with just a developer token. Forum reports say it will, via `GET /v1/catalog/us/playlists/{id}`, with catalog songs carrying `attributes.isrc`. | Fetch one of my shared playlists | Record in an ADR. Scraping Apple's web pages is not a fallback. **2026-10-29: reversed by ADR 0012.** The API was never tried (K2). The public share page held all 52 tracks of one shared playlist, with no ISRCs. A playlist near 100 tracks is still untested. |
| K2 | **Known cost, not a risk:** an Apple developer token needs a MusicKit key, which needs the **$99/yr Apple Developer Program**. There's no individual student waiver. | Ask the instructor or SU IT whether there's a university developer team I can join | Decide by Oct 9: join SU's team, pay $99, or repoint (§3). **2026-10-29, 20 days late:** SU has no team. Neither pay nor repoint: read the share page instead (ADR 0012). |
| K3 | **Known cost:** since Mar 2026 a dev-mode Spotify app's owner account must have **Premium**. It's also a gray area whether Spotify's policy allows one app-owned account to make public playlists for other people. It's not explicitly banned, but the Policy bars apps that "replicate a core user experience." | Confirm a Premium account for Crossfade. Reread the Developer Policy. Create one test playlist via `POST /me/playlists`. | If the policy rules it out, fall back to recipient OAuth (rejected in D1), capped at 5 allowlisted friends, with S8's preview-first flow back in scope. |
| K4 | Spotify Free on mobile limits on-demand play to a daily allowance (since Sep 2025), so a Free recipient may hit shuffle or skip caps | Open a test playlist on a Free account | Accept it. Audio still plays. R4 keeps the order even if the listener's tier doesn't honor it. |

## 10. Left to the architecture doc (Oct 11)

These are how-questions, not what-questions. The requirements above don't change
whatever the answers turn out to be:

- how progress reaches the phone (polling vs. server-sent events)
- escaping quotes inside Spotify's `track:"…"` query
- which unit "100 characters" is measured in (Spotify's limit decides)
- how the rate limit and the links are stored

## 11. Changes this PRD makes to the backlog

These go into `backlog.md` in the next commit, so the backlog stays the source of truth.

- **S7 AC 1:** "connected Apple Music account" becomes "a pasted shared playlist link."
  "Under 10 seconds" becomes R1's 15 seconds for 25 tracks, with visible progress.
- **S7 AC 2:** "connects Spotify" is removed. "At least 90% playable" moves out of the AC
  and into the benchmark (§8), because it's a property of the catalog, not a pass/fail
  on one playlist.
- **S7 AC 4:** "never substituted with a different recording" is now testable, defined
  by R2's rules. The reason text becomes `Not found on Spotify (US)`, because v1 can't
  tell "not on Spotify" apart from "not found."
- **S8:** it's satisfied by design (D1). "Save to library" moves out of scope.
- **S6:** it's out of v1. Nobody connects, so there's nothing for a family-plan owner
  to see.
- **MVP slice, shots 1 and 3:** the connect steps are removed.

## 12. What building changed in this PRD (since CP-M2, Sep 27)

The requirements above are the September decisions. Building showed where they were wrong.
Each change is an ADR; this is the list, oldest first, so the two can be read together.

| Date | Changed | Why | ADR |
|---|---|---|---|
| Oct 29 | R1/R2 read Apple's **public share page**, not the Apple Music API; no ISRCs, so no `exact` tier in v1 | The API needs the $99/yr Apple Developer Program (K2); the share page had all 52 tracks | 0012 |
| Nov 12 | **Senders sign in with Google**, replacing the one passcode; the daily link limit is per account. Recipients still never sign in (D1 holds for them) | The founder wanted anyone to use it with their own account, and every link is still built on Crossfade's one Spotify account, so strangers still had to be stopped from filling it | 0019 |
| Nov 19 | R2/R3: an unmatched song may show **Spotify's nearest version as a link**, never in the playlist | A real run of *70 degrees out* left three songs unmatched that Spotify had in another version (a Radio Edit, a copy 4.8 s longer, an explicit-only copy), and the friend had no way to find them | 0026 |
| Nov 19 | R1 splits into **match → edit → publish**: the sender removes songs or adds one before anything reaches Spotify | Founder request: remove songs, or search Spotify and add some, before anything reaches Spotify | 0029 |
| Nov 29 | Links live in the database, not the browser; the sender can **edit a playlist after sending it** (S19) | Links didn't show on the sender's other devices, a rename never reached the friend, and Delete said "removed" while the link kept working; a friend testing the app expected to fix a playlist after sending it | 0031, 0032 |
| Nov 29 | Research **closes at two interviews**; S7's evidence is recorded as split | Three were planned in September, but no course requirement asks for a third; the demo and reflection say the evidence is one each way | 0033 |
| Dec 2 | **Send to**: Apple Music, YouTube or copied Spotify songs in, Spotify, Apple Music or YouTube Music out. R2's rule is reused for Apple Music and YouTube matches; R3's miss line becomes `Not found on <app> (US)`; R5's single **Play in Spotify** button is per app (none for Apple Music, **Play all on YouTube** for YouTube) | Founder request. Spotify won't let an app read someone's playlist, so Spotify in means pasting songs; Apple won't make a playlist without the friend signing in (D1) | 0038, 0039 |
| Dec 2 | R5 **delete** removes the Spotify playlist too, database first | A deleted link's playlist kept playing on Crossfade's account | 0040 |
| Dec 2 | Friends, profiles, one Playlists list and a welcome screen (S13, S17, S21) | Founder requests, holding pen, `Evidence: NONE` | 0034–0037 |
| Dec 7 | R2's **search** drops `(feat. …)` from the title; the close rule is unchanged. §8's benchmark: 92.3% matched, 0 wrong of 183 | The first benchmark run matched 88.5%: Spotify returned nothing for titles with a feature in them | 0041 |

What didn't change: D1 (the friend never signs in or connects anything), R2's close rule
itself (title, primary artist, ±3 s, explicit), the MVP slice, and §8's targets.
