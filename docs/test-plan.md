# Test plan — Crossfade (CP-M4)

**Last updated:** 2026-12-02 (stories built since CP-M4 added: S13, S17, S19, S21, S22, and
delete removing the Spotify playlist). **Runs from a clean clone** (setup in `tests/README.md`):

```
node --test tests/unit/*.test.js     # 140 unit tests, no install, ~2 s
node tests/e2e/run.js                # 11 browser files, 110 checks (Playwright, tests/README.md)
```

"The whole suite" means both. They test different things: the unit tests cover the matching
rules and the server logic (`supabase/functions/create-link/`); the browser checks cover the
pages, against a **fake** server (`tests/e2e/server-stub.js`) that answers with recorded data.
So a matching bug only turns the unit tests red. Seen on purpose in the Move 8 drill below.

Tests were written from the acceptance criteria in `docs/backlog.md` and `docs/02-prd.md`, not
from the code. `tests/e2e/s7.js` says so in its header and failed AC2 for ten days (2026-11-16 →
11-19) until links were saved online. That red run is in `docs/features/S7-tests.md`.

## The MVP slice

From `docs/backlog.md` §5: **Apple Music → Spotify, one direction, one playlist, no recipient
login, honest match report, play.** That's S7 + S8 + the match report (PRD R2, R3). Sender
sign-in (S14, ADR 0019) sits in front of Create, so it's covered too.

## Each acceptance criterion beside its test

### S7 — send one link, friend plays it

| AC | What it says | Covered by |
|---|---|---|
| S7 AC1 | 25-track link, signed in → a link within 15 s, progress shown | `e2e/s7.js` **AC1**; progress lines also `e2e/playlists.js` **P1** |
| S7 AC2 | Friend opens it, **Play in Spotify**, never asked to log in | `e2e/s7.js` **AC2** (a second browser with no session, no saved data) |
| S7 AC3 | 50 tracks → `Matched 47 of 50`, the 3 misses named before sending | `e2e/s7.js` **AC3** |
| S7 AC4 *(negative)* | A miss is greyed with `Not found on Spotify (US)`, never dropped, never substituted; a near version may be offered as a link only (ADR 0026) | `e2e/s7.js` **AC4**; `unit/match.test.js` "Negative: a studio track never matches its (Live)…", "Negative: clean source vs explicit candidate…", "nearVersion…" (3 tests) |

### S8 — nothing written to the recipient

| AC | What it says | Covered by |
|---|---|---|
| S8 AC1 | Opening a link creates nothing in the friend's library; Play in Spotify without login | No-login half: `e2e/s7.js` **AC2**. "Nothing created": **by design, not tested** (below) |
| S8 AC2 *(negative)* | After playing, no new playlist in their library | **Not tested** (below) |

### The match report and matching rules (PRD R2, R3)

| Rule | Covered by |
|---|---|
| R2 title normalization (feat., punctuation, accents; never drops live/remix/…) | `unit/match.test.js`, 5 `normalizeTitle` tests |
| R2 artist, ±3,000 ms inclusive, explicit flags equal | `unit/match.test.js` `closeMismatch` tests, incl. 3000 passes / 3001 fails |
| R2 closest passing length wins (ADR 0024) | `unit/match.test.js` "the closest passing length wins…", real *expectations* case |
| R2 only the first 10 results; music videos never match | `unit/match.test.js` |
| R3 every row present in order, misses greyed, versions shown only when written differently | `e2e/s7.js` AC4, `e2e/playlists.js` **P2**, **P4** |
| R1 errors (bad link, non-US, private, empty, >100 tracks, rate limits, Spotify/DB failures and cleanup) | `unit/create-link.test.js`, ~30 tests, each Negative case names its message |

### Supporting stories in the demo path

| Story | Covered by |
|---|---|
| S14 sign in with Google (4 ACs, one negative) | `e2e/auth.js` **A1–A8f** |
| Edit before the playlist is made (ADR 0029) | `unit/create-link.test.js` match / publish / search tests; `e2e/create-edit.js` **E1–E10** (E6–E9 negative) |
| Your links on every device, rename and delete reach the friend (ADR 0031) | `e2e/my-links.js` **M1–M6** (M3, M5 negative) |
| Delete also removes the Spotify playlist; database first, so a Spotify failure still removes the link (ADR 0040) | `unit/create-link.test.js` "delete marks the link removed, then unfollows…", 2 Negative tests, "deleting an Apple Music link never calls Spotify"; `e2e/my-links.js` **M4**, **M9f** (negative), **M3** (negative) |
| S19 edit a playlist already sent: remove and add songs, the friend's link updates (ADR 0032) | `unit/create-link.test.js` "edit removes songs and adds one…" and its Negative tests; `e2e/my-links.js` **M7**, **M8** (negative) |
| Link CRUD (ADR 0010) | `e2e/link-crud.js` **C1–C5**, `e2e/link-crud-fixes.js` **F-*** |
| Profiles (S18) | `e2e/profile.js`, `unit/profiles-store.test.js` |

**Negative cases** are in every file: S7 AC4, R2's explicit and live-version rules, ~30 R1
failure paths, E6–E9, M3, M5, M8, M9f, A6f–A8f, C1f, C4f, P8f, W4f, W7f, F6f, F7f, F9f, D1f, D6f. **The flow I'd be most embarrassed to ship
broken** is S7 AC2 (friend opens the link, no login, Play in Spotify), the capstone's step 5.

### Built after CP-M4 (holding pen, `Evidence: NONE`, founder requests)

These aren't in the MVP slice. They're tested because they're on screen, and a broken screen
in the demo costs the same whether or not the story had evidence.

| Story | What its ACs say | Covered by |
|---|---|---|
| S17 one Playlists list (ADR 0034) | Links you made and links sent to you in one list, friends' marked *Sent to you by @x*; signed out gets a sign-in card | `e2e/playlists.js` **P8**, **P8b**, **P8f** (negative) |
| S21 welcome screen (ADR 0035) | Once, signed out, first open; Not now / Escape / sign-in never show it again; never for a friend's link | `e2e/welcome.js` **W1–W8** (**W4f**, **W7f** negative) |
| S13 friends (ADR 0036) and friend profiles (ADR 0037) | Find people, ask, accept or decline, remove; send a link in the app; a friend's playlists and *Friends since* only between friends | `e2e/friends.js` **F1–F9f** (**F6f**, **F7f**, **F9f** negative) |
| S22 other directions (ADR 0038, 0039) | Send to Spotify, Apple Music or YouTube Music; a Spotify playlist link explains how to paste its songs; Apple Music misses say `Not found on Apple Music (US)`; YouTube matches under R2 with Play all named after the link, the rest labelled searches; out of quota still makes the link | `unit/sources.test.js` (8 tests); `unit/create-link.test.js` direction tests (Spotify songs → Apple Music, YouTube → Spotify, ADR 0039 matching, 3 Negative tests); `e2e/directions.js` **D1–D7** (**D1f**, **D6f** negative) |

## What I chose not to cover, and why

| Not covered | Why |
|---|---|
| **S8 "nothing created in the friend's library"** | Crossfade never gets access to the friend's Spotify account (ADR 0006), so there's no code path that could write there. A test would assert something the code can't do. Checked by hand in the demo (shot 6). |
| **Audio actually playing** (S7 AC2's third tap) | Happens inside the Spotify app; no browser check can see it. The check stops at a correct `open.spotify.com/playlist/<id>` link. Shot 5 of the demo. |
| **The deployed Edge Functions** (`create-link/server.ts`: Supabase auth check, real database writes, CORS) | They run on Supabase, not in this repo's test runners. The logic they call (`build.ts`) is unit-tested; the glue was checked by hand against the live project on 2026-11-19 (match 50/53 in 5.4 s, publish, second publish refused, `my_links`, `get_link`). A local Supabase + Docker setup wasn't worth it before the gate. |
| **The real Apple share page and real Spotify** | Tests use a saved copy of a real Apple page (`tests/fixtures/`) and a fake Spotify, so they're repeatable offline. Real calls are `scripts/create-link-dry-run.ts --real-spotify` by hand. If Apple changes its page, the unit tests won't notice; the dry run will. |
| **Database access rules** (only your own links via `my_links`, `rename_link`, `delete_link`) | Proved by hand on 2026-11-19: signed-out calls return `permission denied`, tables refuse the publishable key. Not automated, for the same reason as the Edge Functions. |
| **The friends and directions migrations** (`20261202_friends.sql`, `20261202b_friend_profile.sql`, `20261202c_directions.sql`) | Each was run twice in a throwaway in-memory Postgres (PGlite, not a project dependency) with its rules checked: friends 28/28, friend profile 9/9, directions 25/25, including that a song button can only point at `music.apple.com` or `music.youtube.com`. Then the live permissions were checked by hand after applying. The harness isn't in the repo, so this isn't repeatable from a clean clone. |
| **Real YouTube and iTunes searches** | Faked in the unit tests (`searchYouTube`, `searchApple`). Checked by hand on the live site 2026-12-02: an Apple Music → YouTube Music link matched 22 of 25, and Play all opened the list. |
| **Home charts' real Apple feed** | Stubbed in `e2e/playlists.js` P10. ADR 0017's exception; the error state is tested. |
| **Visual layout** | Checked by screenshots while building (phone 390 px and desktop), not by assertions. |

## Proof the suite catches breaks

`tests/README.md` → *Drill log* (2026-11-19, Move 8): commenting out the explicit-flag check
in `match.ts` turned **5 unit tests red** (PRD R2, S7 AC4). It was reverted with no test changed,
and the suite went green again. Earlier mutations while building: removing the draft-owner
check and shortening the daily-limit window each failed their test (`create-link.test.js`).

2026-12-02, each broken on purpose, seen red, then restored:

| Broke | Turned red |
|---|---|
| Welcome screen shown to signed-in senders | `e2e/welcome.js` **W5** |
| Adding songs allowed on an Apple Music link | unit "an Apple Music link: songs can be removed, not added…" |
| The song list ignoring where a link goes | `e2e/directions.js` **D3**, **D4** |
| YouTube taking the first video instead of R2's close rule | unit "ADR 0039: a song is matched to a video only under R2…" |
| Delete calling Spotify before the database | unit "Negative: the database failing leaves the playlist…" |
| The `dest_url` rule dropped from the directions migration | 4 PGlite checks (one per bad URL) |
