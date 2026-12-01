# Crossfade

A playlist bridge between Apple Music and Spotify. Send one link; the playlist rebuilds
itself as a real, playable playlist in whatever service your friend already uses.

The thing it replaces is a screenshot of a tracklist that the other person has to retype
song by song. Most of the time, they don't — so the playlist never actually gets shared.

**Status (2026-11-19):** 🚧 Building the bridge. The front end is live on Cloudflare Pages,
and `create-link` (Apple link in, Spotify playlist and report out) runs end to end against
the **real** Spotify from the terminal (`scripts/create-link-dry-run.ts --real-spotify`).
`create-link` isn't deployed yet: the database migration comes next. Solo capstone for IST300, Syracuse University, Fall 2026. See *Phases* below.

**Live URL:** https://crossfade-e0a.pages.dev. Every push to `main` deploys it
(Cloudflare Pages, ADR 0027). The old Netlify site, https://crossfademusic.netlify.app, is
frozen on the 2026-11-16 version: Netlify paused its deploys. Links made on the site are
still saved in that browser only (ADR 0010), so a friend can't open them yet. `/p/sample` works for anyone.

## Run it

**You need:**
- **Python 3.9 or newer** to run the app (macOS ships with one). Check: `python3 --version`.
- **Node 24** for the tests. They run the server's TypeScript files directly, with no build
  step, and they're tested on Node 24; older versions may refuse the `.ts` files.
  Check: `node --version` should print `v24.…`. Node comes with npm, which the browser tests need.
- **An internet connection.** Creating a link calls Crossfade's Supabase server.

You don't need npm, a build step or any keys to run the app itself.

```bash
git clone https://github.com/aavalo11/my-capstone-aaliyah.git
cd my-capstone-aaliyah
cp .env.example .env        # optional for now, see Secrets below
python3 -m http.server 8000 --bind 127.0.0.1 --directory src
```

Open http://localhost:8000. Stop it with `Ctrl+C`.

**Use port 8000, exactly as above.** Google sign-in only returns to `http://localhost:8000` or
`http://127.0.0.1:8000` (set in Supabase), and Crossfade's server only accepts requests from
those two addresses. On another port the pages load, but **Sign in** and **Create** fail. If
8000 is busy, stop whatever is using it (`lsof -i :8000` shows it) rather than changing the port.

**Pass signal:** Home shows *Nothing added yet* and the *Top songs* chart. Then tap the
profile icon (top left) → **Sign in with Google**, and you land on *Account*, which reads
Supabase. If Account says *Couldn't load your profile*, the free Supabase project is
probably paused (see *Things that went wrong* below).

**The MVP flow, end to end:** signed in, open **Create**, paste a shared US Apple Music
playlist link (for example
`https://music.apple.com/us/playlist/70-degrees-out/pl.u-LdbqEzvu2jzpe8D`) and a name, tap
**Create link**. You see *Matching 12 of 53…*, then the report with **Create playlist** at
the top (remove songs or search to add some first if you like). Tap it: a real Spotify
playlist is made on Crossfade's account and you get the link with **Share**. Open that link
in a private window or on a phone: no sign-in, the songs, and **Play in Spotify**. The
matching runs on Crossfade's Supabase Edge Functions, so this needs the internet but no
keys on your machine.

**Secrets:** the app itself needs no `.env`. Its Supabase URL and **publishable** key are
public by design and already in `src/config.js`. The `.env` is only for the terminal
scripts in `scripts/`. `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` come from the
Crossfade Spotify developer app (developer.spotify.com → Dashboard → the app → Settings).
`SPOTIFY_REFRESH_TOKEN` comes from `scripts/spotify-refresh-token.ts`. The three Spotify
values are also set as Supabase secrets for the Edge Functions (ADR 0029).
`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` can be copied from `src/config.js`. Senders
sign in with Google (ADR 0019); friends opening a link never sign in.

**Tests:**

```bash
node --test tests/unit/*.test.js                               # no install
cd tests && npm install && npx playwright install chromium && cd ..   # first time only (downloads ~150 MB)
node tests/e2e/run.js
```

What each test covers, and what isn't tested and why: `docs/test-plan.md`.

---

## Phases

Each phase links to what it produced. Dates are from the commit history.

| # | Phase | When | What came out of it | State |
|---|---|---|---|---|
| 1 | **Concept** | Sep 9–17 | `docs/01-concept-brief.md`, repointed once to cross-service sharing | Done |
| 2 | **Research** | Sep 10 → | W01 (`interview-01.md`) **declined** the cross-service premise; W02 (`interview-02.md`, Oct 10) **supports** it moderately. Closed at two, W03 dropped (ADR 0033) | Closed: **evidence split**, the biggest risk |
| 3 | **Backlog** | Sep 17 | `docs/backlog.md`: stories, MoSCoW, MVP slice; ADRs 0002–0005 | Done; evidence for S7 split (ADR 0033) |
| 4 | **Requirements** | Sep 27 | `docs/02-prd.md` (CP-M2); ADR 0006, nobody logs in | Done, revised as the build goes |
| 5 | **Prototypes** | Oct 1–16 | Three clickable prototypes in `docs/design/` | Done |
| 6 | **Architecture and stack** | Oct 8–16 | `docs/03-architecture.md` (CP-M3); Supabase + plain HTML (ADR 0007), Netlify (ADR 0008) | Done |
| 7 | **Front end** | Oct 8–26 | `src/`: Home, Create, link CRUD (ADR 0010), the friend's match report (ADR 0009); `tests/` | Done, on sample data |
| 8 | **Outside services** | Oct 29–Nov 3 | Read Apple's public share page, no key (ADR 0012); first outside call (ADR 0013); pay for Spotify Premium (ADR 0014) | Done |
| 9 | **The bridge: `create-link`** | Nov 5–19 | Apple reader, R2 matching, steps 1–9 with retries and cleanup, a dry run against a real playlist (ADR 0015) | Done |
| 10 | **Deploy and go live** | Nov 19–29 | Spotify credentials; the links/builds migration; three Edge Functions with edit-before-publish (ADR 0029); Create, the friend's page and Made by me on the real database (ADR 0031); Cloudflare Pages (ADR 0027); `docs/test-plan.md` | **Done** (CP-M4) |
| 11 | **Benchmark and demo** | after 10 | Match-rate benchmark (PRD §8) on 5 playlists, then the six-shot screen recording | Not started |

### Phase 9 on screen

Create plays back one recorded `create-link` run (ADR 0015). The 52 tracks are really from
Apple Music; **every Spotify match is fake**, and the screen labels it as a sample. The
screenshots below are from 2026-11-05, before the `Sample` labels were shortened.

| Reading | Matching | Report, then the link |
|---|---|---|
| ![Reading playlist…](docs/design/screenshots/create-build-1-reading.png) | ![Matching 24 of 52…](docs/design/screenshots/create-build-2-matching.png) | ![Matched 48 of 52, with the 4 misses named](docs/design/screenshots/create-build-3-report.png) |

## Who it's for

| | |
|---|---|
| **Sender** | On Apple Music, on her phone, mid-conversation. Needs it to take five seconds. |
| **Recipient** | On Spotify, often a free or family-plan account. Wants to hear the playlist without it being written into their library uninvited. |

## The job it does

> When a friend and I are on different music services and I want to share a playlist
> with them, I want to send one link that rebuilds the playlist in whatever app they
> already use, so we can trade music without either of us switching services or adding
> songs one at a time.

## MVP slice

Apple Music → Spotify, one direction, one playlist: preview it, see an honest match
report, press play. Deliberately smaller than the MUST column.

The demo test: a friend opens a texted link, sees `Matched 23 of 25` with the two
failures named, taps play, and **audio comes out of the phone** — then closes the app and
finds nothing was added to their library. No step where you have to say "and then imagine
it saves."

## What it will never do

- **Move audio files between services.** Downloads are DRM-encrypted and licensed to the
  account, not the listener. The bridge moves track identities; each person plays on
  their own subscription.
- **Guarantee perfect matching.** Remixes, live versions, explicit vs. clean, and
  regional availability all break it. An honest `matched 47 of 50` beats a silent
  substitution.
- **Synchronize playback across services.** No public API exposes playback position on
  another service.

## Repo layout

```
docs/01-concept-brief.md   CP-M1 · what it is and why          (done)
docs/02-prd.md             CP-M2 · requirements                (due Sep 27)
docs/03-architecture.md    CP-M3 · how it's built              (due Oct 11)
docs/backlog.md            Lab 3 · 11 stories, MoSCoW, MVP     (done)
docs/research/             interview notes, verbatim + reading
docs/design/               UI notes, prototypes, wireframes/ for sketch photos
docs/decisions/            one file per call that could have gone otherwise
docs/features/             one card per built feature: checks, evidence, what I corrected
supabase/schema.sql        database setup, run once in the dashboard
supabase/functions/        create-link: Apple reader, R2 matching, the build (not deployed yet)
scripts/                   terminal tools: one Spotify search, the create-link dry run
src/                       the app: plain HTML/CSS/JS (started 2026-10-08)
tests/                     unit tests + Playwright browser checks (started 2026-10-26)
.env.example               the secrets the Week 9 bridge needs, names only
```

## Running this project

**Stack:** Supabase (hosted database, and later Edge Functions and Auth) plus plain
HTML, CSS and JavaScript. No framework, no build step, no `npm install`. Why:
`docs/decisions/0007-supabase-and-plain-html.md`.

### What has to exist on the machine

| Thing | Why | Check |
|---|---|---|
| Python 3 | Only to serve `src/` at a local address. It comes with macOS. | `python3 --version` |
| A browser | To open the app | — |
| A Supabase project | The database. It's hosted, so nothing gets installed for it. | supabase.com dashboard → `crossfade` |

Nothing is installed system-wide. The Supabase CLI and Docker aren't needed yet; they
arrive in Week 9 with Edge Functions.

### Start it

From the repo folder:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory src
```

Open **http://localhost:8000**. Stop the server with `Ctrl+C`.

**Pass signal:** Home shows *Nothing added yet* and *Top songs*, and signing in reaches
*Account* (ADR 0021: Home shows only your own links).

### Connect Supabase (once per project)

1. Copy the SQL inside the file (`pbcopy < supabase/schema.sql`), paste it into
   Supabase → **SQL Editor**, and run it. Paste the SQL itself, not the file name.
   It creates the `links` table, read-only to the public key, and the `profiles` table,
   which signed-in senders can write only their own row of. It's safe to run again.
2. **Project Settings → API Keys**: copy the Project URL and the **publishable** key
   into `src/config.js`. The Project URL is **not** the address in your browser bar:
   - Wrong: `https://supabase.com/dashboard/project/irzqwrznqvtjrrmkddzw`
   - Right: `https://irzqwrznqvtjrrmkddzw.supabase.co`
3. **Never** put the secret or `service_role` key in `src/`. Everything in there is
   public.

### Things that went wrong the first time

| What I saw | What fixed it |
|---|---|
| `syntax error at or near "supabase"` in the SQL Editor | I pasted the file name. Paste the SQL *inside* `supabase/schema.sql`. |
| `Could not find the table 'public.links'` | The SQL never ran. Run it again, or run `notify pgrst, 'reload schema';`. |
| Account says *Couldn't load your profile* after a break | Free Supabase projects pause after about a week of no use. Dashboard → **Restore project**, wait a few minutes. |
| `Address already in use` when starting the server | An old server is still running. Close that terminal, or use port `8001`. |

### What changed from the first draft

I didn't like the layout of the first version, so I reworked it and added ideas I
wanted: more buttons on Home (paste from clipboard, invite a friend, new and top songs),
and a Friends screen that shows how friends interact: their playlists, their songs, and
how similar our taste is.

### Seeing every state

Every screen has an empty and an error state. Add `?demo=empty` or `?demo=error` before
the `#`, for example `http://localhost:8000/?demo=error#/home`. Create plays back a
recorded build before it saves a link (ADR 0015).

To run `create-link` yourself against a real Apple playlist with a fake Spotify:
`node scripts/create-link-dry-run.ts "<Apple Music playlist link>"` (Node 24).

### Running the tests

```sh
node --test tests/unit/*.test.js   # no install; Node 24 (it runs the .ts files directly)
node tests/e2e/run.js              # browser checks; first run needs Playwright, see tests/README.md
```

**Pass signal:** `# fail 0` for the unit tests, then `All browser checks passed`.

### What's real and what isn't (updated 2026-11-05)

| Screen | State |
|---|---|
| Home → Recently added, Your numbers | Real, but local: only the signed-in account's own links. Someone new, or signed out, sees *Nothing added yet* (ADR 0021) |
| Home → New this week, Top songs, Top albums | Real: Apple's free public US chart (no key). New this week is the top 100's songs from the last 14 days. Tapping a song or album opens Spotify's own search (ADR 0022) |
| Create → Paste a link | Sign-in, link and name are checked here. A recorded build plays first, with real Apple tracks and **fake** Spotify matches (ADR 0015). The link and its songs are saved **in this browser only** (ADR 0010) |
| `create-link` (server) | Built and unit-tested with a **fake** Spotify and database. Not deployed; never run against real Spotify |
| Playlists → Made by me | Real, but local: rename and delete the links made on Create. Tap a name to see its songs; each matched song opens in Spotify's search |
| Playlists → Sent to me | Real, but local: friends' links this browser has opened, newest first (ADR 0018, backlog S17, holding pen) |
| Friend page `p.html?code=…` | Shows a link made in this browser with its songs, or *removed* after a delete. `code=sample` is a sample playlist (ADR 0009). **Play in Spotify** appears once a link has a real Spotify playlist |
| Create → Search songs | Hidden. Would search Spotify through the server; holding pen, no evidence yet (backlog S16) |
| Friends | Empty for everyone: *No friends yet*. The sample friends were removed (ADR 0022, backlog S13 holding pen) |
| Profile icon → Account | Real: sign in with Google through Supabase Auth, see your name, email and photo, sign out (ADR 0019, S14). Create needs sign-in, and allows 10 links a day, counted in this browser until `create-link` deploys |
| Account → profile, `/u/<username>` | Real: pick a username, edit your display name and bio, share a profile link anyone can open (ADR 0020, S18, holding pen). Stored in Supabase's `profiles` table. Your playlists aren't on it yet |
| Home → Listening history, Fix a match, How matching works | Hidden. Not built (S12, S9), and matching isn't explained on screen (ADR 0016) |

## A note on the research

The first interview (`docs/research/interview-01.md`) **did not support this product.**
W01 said cross-service sharing would be "nice," then said plainly he *"doesn't mind not
being able to work with other music services."* His actual pain was downloading and cost.

That finding is recorded rather than buried, and the backlog marks the bridge stories as
provisional until two more interviews land. If they come back the same way, the honest
move is to repoint the capstone — see `docs/decisions/0003-best-evidenced-stories-in-could.md`.
