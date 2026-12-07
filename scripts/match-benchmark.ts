// PRD §8.2, the match-rate benchmark (Phase 11): runs Apple Music playlists through the same
// matching the live server uses (build.ts matchPlaylist, R2), with the REAL Apple share page
// and REAL Spotify searches. It only searches: no playlist is made, nothing is saved (the
// database is FAKE, tests/fakes/). It writes a sheet with a blank "Right?" column, because
// PRD §8 says every match is checked by hand, by a person who knows the songs.
//
//   node --env-file=.env scripts/match-benchmark.ts <apple link> [<apple link> …] > docs/research/match-benchmark.md
//
// Needs SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SPOTIFY_REFRESH_TOKEN in .env (README, Secrets).
// Progress goes to stderr, the sheet to stdout. It waits 30 s between playlists (--pause=<s>):
// ~180 searches back to back hit Spotify's rate limit (429) on 2026-12-02, which measured the
// limit, not the matching.

import { fetchPlaylist } from "../supabase/functions/create-link/apple.ts";
import { matchPlaylist, randomCode, type Deps, type Report } from "../supabase/functions/create-link/build.ts";
import { connectSpotify } from "../supabase/functions/create-link/spotify.ts";
import { FakeDb } from "../tests/fakes/fake-db.mts";

const links = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const pauseS = Number((process.argv.find((a) => a.startsWith("--pause=")) ?? "--pause=30").slice(8)) || 0;
const secret = (name: string) => { const v = process.env[name]; return v && v !== "YOUR_KEY_HERE" ? v : ""; };
const env = { clientId: secret("SPOTIFY_CLIENT_ID"), clientSecret: secret("SPOTIFY_CLIENT_SECRET"), refreshToken: secret("SPOTIFY_REFRESH_TOKEN") };
if (!links.length) {
  console.error("Give one or more Apple Music playlist links. PRD §8 asks for 5 playlists, 150+ songs in all.");
  process.exit(1);
}
if (!env.clientId || !env.clientSecret || !env.refreshToken) {
  console.error("Needs SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SPOTIFY_REFRESH_TOKEN in .env. Run with --env-file=.env.");
  process.exit(1);
}

const notUsed = async () => { throw new Error("not used by an Apple Music → Spotify benchmark"); };
const cell = (s: unknown) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
const mmss = (ms: number | null) => ms == null ? "" : Math.floor(ms / 60000) + ":" + String(Math.round(ms / 1000) % 60).padStart(2, "0");

type Run = { link: string; error?: string; report?: Report; ms: number };
const runs: Run[] = [];
for (const [n, link] of links.entries()) {
  if (n > 0 && pauseS) { console.error("  (waiting " + pauseS + " s for Spotify's rate limit)"); await new Promise((r) => setTimeout(r, pauseS * 1000)); }
  const db = new FakeDb(); // a fresh one each time, so the hourly build limit never counts these
  const deps: Deps = {
    userId: "benchmark",
    readApple: (url) => fetchPlaylist(url),
    readYouTube: notUsed, searchApple: notUsed, searchYouTube: notUsed,
    connectSpotify: () => connectSpotify(env),
    db,
    now: () => Date.now(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    randomCode,
    newBuildId: () => crypto.randomUUID(),
    log: (event, data) => { if (event !== "matched") console.error("  log:", event, JSON.stringify(data)); },
  };
  console.error("Matching " + link + " …");
  const t0 = Date.now();
  const out = await matchPlaylist({ link, build_id: crypto.randomUUID(), to: "spotify" }, deps);
  const ms = Date.now() - t0;
  if ("error" in out.body) { runs.push({ link, error: out.http + " " + out.body.error, ms }); continue; }
  runs.push({ link, report: out.body.report, ms });
  console.error("  " + out.body.report.name + ": matched " + out.body.report.matched + " of " + out.body.report.total + " in " + (ms / 1000).toFixed(1) + " s");
}

const ok = runs.filter((r) => r.report) as Required<Run>[];
const total = ok.reduce((n, r) => n + r.report.total, 0);
const matched = ok.reduce((n, r) => n + r.report.matched, 0);
const pct = (a: number, b: number) => b ? (100 * a / b).toFixed(1) + "%" : "–";
const today = new Date().toISOString().slice(0, 10);

const lines: string[] = [];
const say = (s = "") => lines.push(s);
say("# Match-rate benchmark (PRD §8.2, Phase 11)");
say();
say("**Run:** " + today + " with `scripts/match-benchmark.ts`: real Apple share pages, real Spotify searches, the");
say("server's own matching (R2). No playlists were made. **Checked by hand:** _not yet_ (fill in **Right?** below).");
say();
say("**Targets (PRD §8):** matched ≥ 90%, wrong matches ≤ 2% of all tracks. Below 80% matched or above 5% wrong");
say("means CB-01's unknown came true: an ADR, and a decision on S9, before any polish.");
say();
say("## Results");
say();
say("| Playlist | Songs | Matched | Unmatched | Matched % | Wrong (by hand) | Time to match |");
say("|---|---|---|---|---|---|---|");
for (const r of runs) {
  if (!r.report) { say("| " + cell(r.link) + " | – | – | – | – | – | failed: " + cell(r.error) + " |"); continue; }
  const p = r.report;
  say("| " + cell(p.name) + " | " + p.total + " | " + p.matched + " | " + (p.total - p.matched) + " | " + pct(p.matched, p.total) +
    " | _?_ | " + (r.ms / 1000).toFixed(1) + " s |");
}
say("| **All " + ok.length + "** | **" + total + "** | **" + matched + "** | **" + (total - matched) + "** | **" + pct(matched, total) +
  "** | _?_ of " + total + " | " + (ok.reduce((n, r) => n + r.ms, 0) / 1000).toFixed(1) + " s in all |");
say();
say("Every match is `close` (R2): v1 reads no ISRCs, so there are no `exact` matches (ADR 0012). **Time to match**");
say("is reading the Apple page plus every Spotify search, from this computer; the live server's is similar");
say("(2026-11-19: 50 of 53 in 5.4 s). It isn't the sender's whole 5-second budget, which also covers pasting.");
say();
say("## Checking by hand");
say();
say("For each row, open the Spotify link and mark **Right?**: `✓` the same recording, or `✗` with why: a different");
say("song, or a live, sped-up, karaoke or remix version of a studio original (PRD §8). Then count the ✗s into **Wrong**");
say("above. Unmatched songs are listed after each table: check whether Spotify really doesn't have them.");
for (const r of ok) {
  const p = r.report;
  say();
  say("### " + cell(p.name) + " (" + p.matched + " of " + p.total + ")");
  say();
  say(cell(r.link));
  say();
  say("| # | Apple Music | Length | Spotify match | Right? |");
  say("|---|---|---|---|---|");
  for (const t of p.tracks.filter((x) => x.tier !== "unmatched" && x.spotify)) {
    say("| " + t.position + " | " + cell(t.title) + " · " + cell(t.artist) + " | " + mmss(t.duration_ms) +
      " | [" + cell(t.spotify!.title) + " · " + cell(t.spotify!.artists) + "](https://open.spotify.com/track/" + t.spotify!.id + ") |  |");
  }
  const misses = p.tracks.filter((x) => x.tier === "unmatched");
  if (misses.length) {
    say();
    say("**Unmatched (" + misses.length + "):** " + misses.map((t) => cell(t.title) + " · " + cell(t.artist) +
      (t.near ? " (Spotify has a near version: " + cell(t.near.title) + ")" : "")).join("; ") + ".");
  }
}
console.log(lines.join("\n"));
