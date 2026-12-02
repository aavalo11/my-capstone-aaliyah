# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Crossfade** (IST300 solo capstone): paste a shared Apple Music playlist link, get one link a friend opens as a playable Spotify playlist. The name is a metaphor. The app can't control crossfade.
- **Sender:** on Apple Music, on her phone, mid-chat. It has to take about 5 s or she sends a screenshot. **Recipient:** on Spotify, never logs in, nothing is written to their library.
- Apple Music → Spotify is the MVP slice. The other directions (Send to, ADR 0038), Friends and the welcome screen are founder requests in the holding pen with `Evidence: NONE`. Don't present them as what users asked for.
- These are assumptions. **W01 declined the cross-service premise; W02 supports it moderately: retyping a friend's playlist is tedious, but the notes don't say which app the friend was on. Research closed at two (ADR 0033), so the evidence is split.** Say so when evidence contradicts the idea.

## Run and check
- `python3 -m http.server 8000 --bind 127.0.0.1 --directory src` → http://localhost:8000. No build, no npm. Port 8000 only: Google sign-in and the server's CORS allow nothing else.
- Empty and error states: add `?demo=empty` or `?demo=error` before the `#`. Recipient page: `p.html?code=sample` (also `code=nope`). Welcome screen: `?demo=welcome`.
- Checks: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --virtual-time-budget=3000 --dump-dom "<url>"`.
- Tests: `node --test tests/unit/*.test.js` (no install) and `node tests/e2e/run.js` (Playwright, set up per `tests/README.md`). Playwright stays inside `tests/` (ADR 0011). Break the feature once on purpose and watch its test fail before calling a test done.

## Rules
- `docs/backlog.md` is the source of truth. If a request contradicts it, say so.
- Evidence comes only from `docs/research/`. A story with no quote goes in the holding pen as `Evidence: NONE`.
- Don't over-read field notes. If one is ambiguous, ask (ADR 0004: an over-read note cost S3 its evidence).
- Every story has a failure-path AC. Every feature has an empty state and an error state.
- Fake data is labelled on screen and marked `TODO(W10): real data`.
- The browser never calls Apple, Spotify, YouTube or iTunes, except Home's keyless chart feed (ADR 0017). Only the publishable key goes in `src/`. Use `esc()` on every interpolated string, and only put URLs from an allowlisted host in an `href` (`report-view.js`).
- A decision that could have gone another way gets a five-line ADR in `docs/decisions/` first. No new dependency without saying why.
- Check what an outside service allows (a real call, a dated note in the ADR) before building on it. Spotify's 2026 rules block reading other people's playlists; don't work around a refusal.

## Server and database
- Server code in `supabase/functions/` runs on Deno and is unit-tested on Node by stripping types. No TypeScript-only syntax Node can't strip: no constructor parameter properties, no enums.
- Database changes are a new file in `supabase/migrations/`, safe to run twice, tested in a throwaway PGlite first (installed in a temp folder, never a project dependency). Applying one to the live project, and deploying functions, needs my OK each time. Migration before the functions that use it.
- Tables have no grants; the browser goes through security-definer functions that check `auth.uid()`.
- Never print or commit a secret. Don't read `.env` values; check names only. I set secrets myself, in the Supabase dashboard.
- Shell is zsh: a flag list in `$VAR` isn't split. Use an array.

## Never propose
- Moving audio between services (DRM), controlling crossfade/transitions, or cross-service synced playback. No API allows any of them.
- Recipient login or account connection (ADR 0006). That's also why a link sent to Apple Music is a button per song, never a playlist.
- Substituting a different recording. Unmatched shows `Not found on <app> (US)` (PRD R2; Spotify, or Apple Music per ADR 0038). A YouTube Music search button is labelled as a search, never as a match (ADR 0039).

## Commits
- History is graded (asked / changed / rejected). Add new commits, never rewrite pushed ones. Read the change and message back to me before committing. An OK covers that one change, not the next.
- A backlog or PRD change gets its own commit whose message says why, not bundled into a feature commit.
- Write temp files and screenshots outside the repo, and delete them.
