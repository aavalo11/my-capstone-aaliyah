# Test plan — Crossfade (CP-M4)

**Last updated:** 2026-11-29. **Runs from a clean clone** (setup in `tests/README.md`):

```
node --test tests/unit/*.test.js     # 112 unit tests, no install, ~1 s
node tests/e2e/run.js                # 11 browser files, 109 checks (Playwright, tests/README.md)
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
| Link CRUD (ADR 0010) | `e2e/link-crud.js` **C1–C5**, `e2e/link-crud-fixes.js` **F-*** |
| Profiles (S18) | `e2e/profile.js`, `unit/profiles-store.test.js` |

**Negative cases** are in every file: S7 AC4, R2's explicit and live-version rules, ~30 R1
failure paths, E6–E9, M3, M5, A6f–A8f, C1f, C4f. **The flow I'd be most embarrassed to ship
broken** is S7 AC2 (friend opens the link, no login, Play in Spotify), the capstone's step 5.

## What I chose not to cover, and why

| Not covered | Why |
|---|---|
| **S8 "nothing created in the friend's library"** | Crossfade never gets access to the friend's Spotify account (ADR 0006), so there's no code path that could write there. A test would assert something the code can't do. Checked by hand in the demo (shot 6). |
| **Audio actually playing** (S7 AC2's third tap) | Happens inside the Spotify app; no browser check can see it. The check stops at a correct `open.spotify.com/playlist/<id>` link. Shot 5 of the demo. |
| **The deployed Edge Functions** (`create-link/server.ts`: Supabase auth check, real database writes, CORS) | They run on Supabase, not in this repo's test runners. The logic they call (`build.ts`) is unit-tested; the glue was checked by hand against the live project on 2026-11-19 (match 50/53 in 5.4 s, publish, second publish refused, `my_links`, `get_link`). A local Supabase + Docker setup wasn't worth it before the gate. |
| **The real Apple share page and real Spotify** | Tests use a saved copy of a real Apple page (`tests/fixtures/`) and a fake Spotify, so they're repeatable offline. Real calls are `scripts/create-link-dry-run.ts --real-spotify` by hand. If Apple changes its page, the unit tests won't notice; the dry run will. |
| **Database access rules** (only your own links via `my_links`, `rename_link`, `delete_link`) | Proved by hand on 2026-11-19: signed-out calls return `permission denied`, tables refuse the publishable key. Not automated, for the same reason as the Edge Functions. |
| **Home charts' real Apple feed** | Stubbed in `e2e/playlists.js` P10. ADR 0017's exception; the error state is tested. |
| **Visual layout** | Checked by screenshots while building (phone 390 px and desktop), not by assertions. |

## Proof the suite catches breaks

`tests/README.md` → *Drill log* (2026-11-19, Move 8): commenting out the explicit-flag check
in `match.ts` turned **5 unit tests red** (PRD R2, S7 AC4). It was reverted with no test changed,
and the suite went green again. Earlier mutations while building: removing the draft-owner
check and shortening the daily-limit window each failed their test (`create-link.test.js`).
