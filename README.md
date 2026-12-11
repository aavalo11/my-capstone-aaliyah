# Crossfade

A playlist bridge between Apple Music and Spotify. Send one link; the playlist rebuilds
itself as a real, playable playlist in whatever service your friend already uses.

The thing it replaces is a screenshot of a tracklist that the other person has to retype
song by song. Most of the time, they don't — so the playlist never actually gets shared.

**Status (2026-12-11):** Live end to end. The front end is on Cloudflare Pages, and the
server (five Supabase Edge Functions: match, search, publish, edit, delete) runs against the
**real** Spotify and database. The PRD §8 benchmark is done: 92.3% matched, 0 wrong
(`docs/research/match-benchmark.md`). Solo capstone for
IST300, Syracuse University, Fall 2026. See *Phases* below.

**Live URL:** https://crossfade-e0a.pages.dev. Every push to `main` deploys it
(Cloudflare Pages, ADR 0027). The old Netlify site, https://crossfademusic.netlify.app, is
frozen on the 2026-11-16 version: Netlify paused its deploys, so
it's missing everything since, including the real server; use the Cloudflare one. `/p/sample` works for anyone.

## How to run it

**What it is:** a web app for someone who wants to send a friend a playlist that's on a
different music app: paste an Apple Music playlist link (or a YouTube playlist, or songs
copied from Spotify), and the friend gets one link that plays it in Spotify, Apple Music or
YouTube Music, without signing in.

### You need

- **Python 3.9 or newer**, only to serve the app's files (macOS ships with one). Check: `python3 --version`.
- **Node 24**, only for the tests. They run the server's TypeScript files directly, with no
  build step; older Node versions refuse the `.ts` files. Check: `node --version` prints `v24.…`.
  Node comes with npm, which the browser tests need once.
- **A Google account**, to sign in as a sender. Friends opening a link never sign in.
- **An internet connection.** Making a link calls Crossfade's own hosted server (Supabase),
  which is already set up: you don't need a Supabase, Spotify or Google Cloud account.

### Get the code and install

```bash
git clone https://github.com/aavalo11/my-capstone-aaliyah.git
cd my-capstone-aaliyah
```

There is nothing to install for the app: no `npm install`, no build step. The browser tests
need Playwright once, under *Run the tests* below.

### Secrets

```bash
cp .env.example .env
```

**To run the app and the tests, leave every value as it is.** The app's Supabase address and
**publishable** key are public by design and already in `src/config.js`; the real secrets live
on Crossfade's server (Supabase secrets), never on your machine. The `.env` is only for the
maintainer's terminal scripts in `scripts/`. Where each value comes from:

| Variable | Used by | Where it comes from |
|---|---|---|
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | `scripts/` (and the server, as Supabase secrets) | developer.spotify.com → Dashboard → the Crossfade app → Settings |
| `SPOTIFY_REFRESH_TOKEN` | `scripts/` (and the server) | Run `node --env-file=.env scripts/spotify-refresh-token.ts` once and sign in as Crossfade's Spotify account |
| `YOUTUBE_API_KEY` | the server only (YouTube links, ADR 0038) | Google Cloud → APIs & Services → enable YouTube Data API v3 → Credentials → API key |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | a terminal `curl` check | Copy both from `src/config.js` (Supabase → Project Settings → API) |

### Start it

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory src
```

Then open **http://localhost:8000**. Stop it with `Ctrl+C`.

**Use port 8000, exactly as above.** Google sign-in only returns to `http://localhost:8000` or
`http://127.0.0.1:8000`, and Crossfade's server only accepts requests from those two addresses.
On another port the pages load, but **Sign in** and **Create** fail. If 8000 is busy, stop
whatever is using it (`lsof -i :8000` shows it) rather than changing the port.

**Pass signal:** the first time, a welcome screen fades in; tap **Not now**. Home shows
*Nothing added yet* and the *Top songs* chart.

### Try it

- **Account:** there's no test password. Tap the profile icon (top left) → **Sign in with
  Google** and use any Google account; you land on *Account*. Pick a username there if you
  want to try Friends.
- **The app starts empty**, so make a link: open **Create**, give it a name, paste this shared
  US Apple Music playlist, leave **Send to** on Spotify, and tap **Create link**:
  `https://music.apple.com/us/playlist/70-degrees-out/pl.u-LdbqEzvu2jzpe8D`
  You see *Matching 12 of 53…*, then the report (remove songs or search to add some), then
  **Create playlist**, a real Spotify playlist on Crossfade's account, and the link with **Share**.
- **Be the friend:** open that link in a private window or on a phone: no sign-in, the songs,
  and **Play in Spotify**. A sample needs no sign-in at all: http://localhost:8000/p.html?code=sample
- **Other directions:** paste the same link with **Send to** on Apple Music or YouTube Music.
- **Empty and error states:** add `?demo=empty` or `?demo=error` before the `#`, for example
  http://localhost:8000/?demo=error#/home.
- **If Sign in or Account says it couldn't load:** Crossfade's free Supabase project pauses
  after about a week of no use. Ask the maintainer to restore it (Supabase dashboard →
  **Restore project**, a few minutes).

### Run the tests

```bash
node --test tests/unit/*.test.js                                      # no install, ~2 s
cd tests && npm install && npx playwright install chromium && cd ..   # first time only (~150 MB)
node tests/e2e/run.js                                                 # starts its own server on port 8123
```

**Pass signal:** `ℹ fail 0`, then `All browser checks passed`. The app can stay running on 8000
meanwhile. What each test covers, and what isn't tested and why: `docs/test-plan.md`.

Heads-up: `npx playwright install chromium` can delete **older** Playwright browsers cached
on your machine by other projects; those projects re-download theirs next time they run.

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
| 11 | **After the gate, and the benchmark** | Dec 2 → | One Playlists list and a welcome screen (ADR 0034, 0035); Friends and profiles (ADR 0036, 0037); Send to Spotify, Apple Music or YouTube Music (ADR 0038, 0039); delete removes the Spotify playlist (ADR 0040); the match-rate benchmark (PRD §8) on 5 playlists, 183 songs: 92.3% matched, 0 wrong (ADR 0041 fixed `feat.` searches); then the six-shot screen recording | Benchmark done; recording left |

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
supabase/schema.sql        first database setup (profiles); maintainer only
supabase/migrations/       links, songs and builds tables + database functions (ADR 0029)
supabase/functions/        the five deployed Edge Functions; shared code in create-link/
scripts/                   terminal tools: one Spotify search, the create-link dry run
src/                       the app: plain HTML/CSS/JS (started 2026-10-08)
tests/                     unit tests + Playwright browser checks (started 2026-10-26)
.env.example               the secrets the Week 9 bridge needs, names only
```

## Running this project

> **Running it yourself? Use *How to run it* at the top; that's all you need.** This section is the
> maintainer's setup notes. You don't need your own Supabase project: the app already points
> at Crossfade's, and its public key is in `src/config.js`.

**Stack:** Supabase (hosted database, Edge Functions and Auth) plus plain HTML, CSS and
JavaScript. No framework, no build step, no `npm install` for the app. Why:
`docs/decisions/0007-supabase-and-plain-html.md`.

### What has to exist on the machine

| Thing | Why | Check |
|---|---|---|
| Python 3 | Only to serve `src/` at a local address. It comes with macOS. | `python3 --version` |
| A browser | To open the app | — |
| A Supabase project | **Maintainer only.** The database and server. It's hosted, so nothing gets installed for it. | supabase.com dashboard → `crossfade` |

Nothing is installed system-wide. Deploying the Edge Functions uses the Supabase CLI
through `npx` (`supabase/config.toml`); Docker isn't needed.

### Start it

From the repo folder:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory src
```

Open **http://localhost:8000**. Stop the server with `Ctrl+C`.

**Pass signal:** Home shows *Nothing added yet* and *Top songs*, and signing in reaches
*Account* (ADR 0021: Home shows only your own links).

### Connect Supabase (maintainer only, once per project)

Skip this unless you're setting up your own copy of the server. A classmate running the
app doesn't need it.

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
| `Address already in use` when starting the server | An old server is still running on 8000. Close that terminal, or find it with `lsof -i :8000`. Don't switch ports: sign-in and Create only work on 8000. |

### What changed from the first draft

I didn't like the layout of the first version, so I reworked it and added ideas I
wanted: more buttons on Home (paste from clipboard, invite a friend, new and top songs),
and a Friends screen where friends see each other's playlists and how long they've been
friends (ADR 0036, 0037). "How similar our taste is" was in that first idea and was never
built: Crossfade can't see anyone's listening (ADR 0006).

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

### What's real and what isn't (updated 2026-12-02)

| Screen | State |
|---|---|
| Home → Recently added, Your numbers | Real: only the signed-in account's own links. Someone new, or signed out, sees *Nothing added yet* (ADR 0021) |
| Home → New this week, Top songs, Top albums | Real: Apple's free public US chart (no key). Tapping a song or album opens Spotify's own search (ADR 0022) |
| Create → Paste a link | Real: matches on the server against real Spotify, shows *Matching X of N…*, lets you remove songs or search Spotify to add some, then makes a real Spotify playlist on Crossfade's account (ADR 0029). 10 links a day per account, checked on the server |
| Create → Send to | Real (ADR 0038, S22): paste an Apple Music or YouTube playlist link, or songs copied from Spotify, and pick Spotify, Apple Music or YouTube Music. Apple Music: each song matched on Apple's free iTunes Search and opened on its Apple Music page. YouTube Music: the first 25 songs matched to their video (R2's close rule), **Play all on YouTube** for the matches, a labelled search button for the rest (ADR 0039). A Spotify *playlist* link can't be read (Spotify's rules) |
| Welcome screen | Real: shows once, the first time a signed-out visitor opens the app, with Sign in or Not now; never on a friend's link (ADR 0035, S21). `?demo=welcome` shows it again |
| Playlists | One list (ADR 0034). Links you made, in the database: rename, delete, and **Edit songs** after the link is sent (ADR 0031, ADR 0032); delete also removes its Spotify playlist (ADR 0040). Friends' links this browser has opened, marked *Sent to you* (S17) |
| Friend page `/p/<code>` | Real: anyone opens it with no sign-in and sees the songs and **Play in Spotify** (or, for Apple Music and YouTube Music links, a button per song), or *removed* after a delete. `/p/sample` is a sample playlist (ADR 0009) |
| Friends | Real, in the database: search people by username or name, Add friend → Accept or Decline, Remove. Tap a friend for their profile: *Friends since*, how long, and the playlists they made (friends only, ADR 0037). **Send to a friend** on a link's page puts it in their Playlists, marked *Sent to you by @you*. Needs a username (ADR 0036, S13, holding pen) |
| Profile icon → Account | Real: sign in with Google through Supabase Auth, see your name, email and photo, sign out (ADR 0019, S14) |
| Account → profile, `/u/<username>` | Real: pick a username, edit your display name and bio, share a profile link anyone can open (ADR 0020, S18, holding pen). Your playlists aren't on it yet |
| Home → Listening history, Fix a match, How matching works | Hidden. Not built (S12, S9), and matching isn't explained on screen (ADR 0016) |

## A note on the research

The first interview (`docs/research/interview-01.md`) **did not support this product.**
W01 said cross-service sharing would be "nice," then said plainly he *"doesn't mind not
being able to work with other music services."* His actual pain was downloading and cost.

That finding is recorded rather than buried, and the backlog marks the bridge stories as
provisional until two more interviews land. If they come back the same way, the honest
move is to repoint the capstone — see `docs/decisions/0003-best-evidenced-stories-in-could.md`.
