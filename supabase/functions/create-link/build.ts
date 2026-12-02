// create-link (architecture §2), split in three for ADR 0029, with every outside service
// passed in. The Edge Functions hand these the real Apple reader, Spotify and database; tests
// and scripts/create-link-dry-run.ts hand them fakes. Nothing here reads env vars or calls fetch.
//
//   matchPlaylist  R1 steps 2–7: Apple, then R2 matching. Saves a draft. Nothing on Spotify.
//   searchSongs    the edit screen's Spotify search, for songs to add.
//   publishLink    the sender's edits applied to the draft, then R4's playlist and the link.
//   createLink     match, then publish with no edits (the dry run, and most tests).
//   editLink       the sender's edits to a link already sent: the playlist and the rows (ADR 0032).
//
// ADR 0038: the playlist can come from Apple Music, YouTube, or songs copied from Spotify, and go
// to Spotify (a real playlist), Apple Music (each song's page) or YouTube Music (a search per song).

import { AppleError, MAX_TRACKS, type ApplePlaylist, type AppleTrack } from "./apple.ts";
import { pickClose, type SpotifyCandidate } from "./match.ts";
import { SpotifyError, type SpotifyCandidateRaw, type SpotifyPort } from "./spotify.ts";
import { ITunesError, type AppleCandidate } from "./itunes.ts";
import { YouTubeError, type YouTubeCandidate } from "./youtube.ts";
import { SERVICE_NAME, SourceError, parseDestination, parseSource, youtubeSearchUrl, type Service, type Source } from "./sources.ts";

export const RATE_LIMIT = 20; // builds per account per rolling hour (R6)
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
export const DAILY_LINKS = 10; // links per account per rolling day (ADR 0019)
export const DRAFT_TTL_MS = HOUR_MS; // a draft older than this can't be published (ADR 0029)
export const MAX_ADDED = 50; // songs the sender can add to one draft
export const SEARCHES_AT_ONCE = 5; // architecture §2, "Speed"
// ADR 0039: a YouTube search is 100 of the 10,000 daily units, so one link searches at most 25.
export const YOUTUBE_SEARCHES_PER_LINK = 25;
export const GIVE_UP_AFTER_MS = 120_000; // a retry wait that would pass this fails instead
export const NAME_MAX = 100; // code points (architecture §5)

export const MSG = {
  signIn: "Sign in to make a link.",
  notPlaylist: "Paste an Apple Music or YouTube playlist link, or songs copied from Spotify.",
  spotifyPlaylist: "Spotify doesn't let apps read a playlist link. On a computer, open the playlist in Spotify, select all its songs (Ctrl+A or ⌘A), copy them, and paste them here.",
  sameService: (s: string) => "That's already " + (/^[AEIOU]/.test(s) ? "an " : "a ") + s + " playlist. Pick a different app to send it to.",
  youtubeOff: "YouTube playlists aren't set up on Crossfade yet.",
  youtubeNotShared: "YouTube wouldn't share this playlist. Check that it's public or unlisted.",
  noEditAdd: "Songs can only be added to playlists sent to Spotify.",
  notUs: "Crossfade only handles US Apple Music links.",
  notShared: "Apple Music wouldn't share this playlist. Check that it's shared by link.",
  empty: "This playlist is empty.",
  tooMany: "This playlist has more than 100 tracks. Crossfade handles up to 100.",
  rateLimited: (min: number) => "Crossfade is rate-limited. Try again in " + min + (min === 1 ? " minute." : " minutes."),
  dailyLimit: "You've made " + DAILY_LINKS + " links today. You can make more tomorrow.",
  draftGone: "That match isn't here anymore. Paste the link again.",
  draftExpired: "That match is over an hour old. Paste the link again.",
  alreadyMade: "You already made a link from this match.",
  badEdit: "Those changes didn't add up. Reload the page and try again.",
  nothingLeft: "There are no songs left to put in the playlist.",
  badSearch: "Type a song or an artist to search.",
  linkGone: "That link isn't one of yours, or it was deleted.",
  noChange: "There's nothing to change.",
  failed: (side: "Apple Music" | "Spotify" | "YouTube" | "Crossfade") => "Something failed on " + side + "'s side. Nothing was sent. Try again.",
};

export type BuildStatus = "running" | "matched" | "ok" | "failed";

// What matchPlaylist saves and publishLink reads back (builds.draft, ADR 0029).
export type Draft = { source_url: string; report: Report };

export type Db = {
  buildTimesSince(ownerId: string, sinceMs: number): Promise<number[]>; // created_at of each build, any order
  insertBuild(id: string, ownerId: string, createdAtMs: number, total: number): Promise<void>;
  updateBuild(id: string, fields: { done?: number; total?: number; status?: BuildStatus }): Promise<void>;
  saveDraft(id: string, draft: Draft): Promise<void>; // and status = matched
  getBuild(id: string): Promise<{ owner_id: string | null; created_at: number; status: BuildStatus; draft: Draft | null } | null>;
  linksSince(ownerId: string, sinceMs: number): Promise<number>;
  saveLink(link: SavedLink): Promise<void>; // links + link_tracks; nothing half-saved
  // ADR 0032: a sent link and its rows, or null; then its rows swapped in one transaction.
  getLink(code: string): Promise<{ owner_id: string; destination: Service; spotify_playlist_id: string | null; deleted: boolean; tracks: SavedLink["tracks"] } | null>;
  replaceLinkTracks(code: string, tracks: SavedLink["tracks"], trackCount: number, matchedCount: number): Promise<void>;
  markDeleted(code: string): Promise<void>; // ADR 0040: sets deleted_at, so the friend's page says removed
};

// "search": a YouTube Music button that opens its search; nothing was matched (ADR 0038).
export type Tier = "exact" | "close" | "unmatched" | "added" | "search";

export type SavedLink = {
  code: string;
  owner_id: string;
  title: string; // the sender's name for it
  source_url: string;
  name: string; // the source playlist's name
  source: Service; // ADR 0038
  destination: Service;
  spotify_playlist_id: string | null; // only when destination is spotify
  track_count: number; // rows on the link
  matched_count: number; // rows in the Spotify playlist
  owner: string | null; // Apple display name (ADR 0025)
  artwork_url: string | null;
  tracks: {
    position: number; // 0-based (architecture §4)
    source_title: string;
    source_artist: string;
    isrc: null; // always null in v1 (ADR 0012)
    tier: Tier;
    spotify_track_id: string | null;
    spotify_title: string | null;
    spotify_artists: string | null;
    artwork_url: string | null; // ADR 0025
    duration_ms: number | null;
    near_track_id: string | null; // ADR 0026, unmatched rows only
    near_title: string | null;
    near_artists: string | null;
    dest_id: string | null; // ADR 0038: the Apple Music song id, for an Apple Music link
    dest_url: string | null; // where the friend's button goes on Apple Music or YouTube Music
    dest_title: string | null;
    dest_artists: string | null;
  }[];
};

export type Deps = {
  userId: string | null; // the signed-in sender, from their Google session (ADR 0019, 0029)
  readApple(link: string): Promise<ApplePlaylist>;
  readYouTube(listId: string): Promise<ApplePlaylist>; // ADR 0038, same shape as Apple's
  searchApple(title: string, artist: string): Promise<AppleCandidate[]>;
  searchYouTube(title: string, artist: string): Promise<YouTubeCandidate[]>; // ADR 0039
  connectSpotify(): Promise<SpotifyPort>;
  db: Db;
  now(): number;
  sleep(ms: number): Promise<void>;
  randomCode(): string;
  newBuildId(): string;
  log(event: string, data?: Record<string, unknown>): void;
};

export type ReportRow = {
  position: number; // 1-based, as shown; an added song continues after the Apple rows
  title: string;
  artist: string;
  tier: Tier;
  spotify: { id: string; title: string; artists: string } | null;
  artwork: string | null; // ADR 0025
  duration_ms: number | null;
  near: { id: string; title: string; artists: string } | null; // ADR 0026
  // ADR 0038: the song on Apple Music or YouTube Music (spotify is null there).
  dest?: { id: string | null; title: string; artists: string; url: string } | null;
};
export type Report = {
  from?: Service; to?: Service; // missing on drafts made before ADR 0038: apple → spotify
  name: string; owner: string | null; artwork: string | null;
  matched: number; total: number; tracks: ReportRow[];
};

export type Outcome<B> = { http: 200; body: B } | { http: number; body: { error: string } };
export type MatchOutcome = Outcome<{ build_id: string; report: Report; publishable: boolean }>;
export type PublishOutcome = Outcome<{ code: string; report: Report; spotify_playlist_id: string | null }>;
export type LinkOutcome = Outcome<{ code: string | null; report: Report }>;
export type SongResult = { id: string; title: string; artists: string; artwork: string | null; duration_ms: number | null; explicit: boolean };
export type SearchOutcome = Outcome<{ songs: SongResult[] }>;
export type EditOutcome = Outcome<{ code: string; tracks: SavedLink["tracks"] }>;
export type DeleteOutcome = Outcome<{ deleted: true; spotify_removed: boolean | null }>;

const fail = (http: number, error: string) => ({ http, body: { error } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TRACK_ID = /^[A-Za-z0-9]{22}$/;

// 10 characters from [A-Za-z0-9], with rejection sampling so every character is equally likely.
export function randomCode(): string {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  while (out.length < 10) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < 248 && out.length < 10) out += A[byte % 62]; // 248 = 4 × 62
    }
  }
  return out;
}

export function playlistName(appleName: string): string {
  const name = Array.from(String(appleName ?? "")).slice(0, NAME_MAX).join("");
  return name.trim() === "" ? "Untitled playlist" : name;
}

// The sender's name for the link and its Spotify playlist, or the Apple name when it's blank.
function linkTitle(given: unknown, appleName: string): string {
  const t = Array.from(String(given ?? "").trim()).slice(0, NAME_MAX).join("");
  return t === "" ? playlistName(appleName) : t;
}

const describe = (from: Service, matched: number, total: number) =>
  "Rebuilt from " + SERVICE_NAME[from] + " by Crossfade. " + matched + " of " + total + " tracks matched.";

// ---------- matchPlaylist: R1 steps 2–7 ----------

export async function matchPlaylist(input: { link?: unknown; build_id?: unknown; to?: unknown }, deps: Deps): Promise<MatchOutcome> {
  const started = deps.now();

  // 1. Signed in. The Edge Function has already checked the session; no user, no build.
  const owner = deps.userId;
  if (!owner) return fail(401, MSG.signIn);

  // 2. What was pasted, and where it's going (ADR 0038).
  let source: Source;
  try {
    source = parseSource(String(input.link ?? ""));
  } catch (e) {
    if (!(e instanceof SourceError)) throw e;
    return fail(400, e.kind === "spotify-playlist" ? MSG.spotifyPlaylist : e.kind === "not-us" ? MSG.notUs
      : e.kind === "too-many" ? MSG.tooMany : MSG.notPlaylist);
  }
  const to = parseDestination(input.to, source.from);
  // No choice means Spotify, so pasted Spotify songs with no choice are "already Spotify" too.
  const asked = input.to === undefined || input.to === null || input.to === "" ? "spotify" : input.to;
  if (!to) return fail(400, asked === source.from ? MSG.sameService(SERVICE_NAME[source.from]) : MSG.notPlaylist);

  // 3–4. Rate limit, then the builds row. From here on the build counts (R6).
  const buildId = typeof input.build_id === "string" && UUID.test(input.build_id) ? input.build_id : deps.newBuildId();
  try {
    const times = (await deps.db.buildTimesSince(owner, started - HOUR_MS)).sort((a, b) => a - b);
    if (times.length >= RATE_LIMIT) {
      // The window drops below the limit when the (n − 19)th oldest build turns an hour old.
      const freesAt = times[times.length - RATE_LIMIT] + HOUR_MS;
      return fail(429, MSG.rateLimited(Math.max(1, Math.ceil((freesAt - started) / 60_000))));
    }
    await deps.db.insertBuild(buildId, owner, started, 0);
  } catch (e) {
    deps.log("db", { step: "rate-limit", error: String(e) });
    return fail(500, MSG.failed("Crossfade"));
  }

  const progress = (fields: Parameters<Db["updateBuild"]>[1]) =>
    deps.db.updateBuild(buildId, fields).catch((e) => deps.log("db", { step: "progress", error: String(e) }));
  const stop = async <T>(out: T) => { await progress({ status: "failed" }); return out; };

  // Spotify is needed to read copied Spotify songs and to match into Spotify, and is only asked
  // once the source has been read, so a bad Apple or YouTube link never reaches it.
  let spotify: SpotifyPort | null = null;
  const connect = async (): Promise<boolean> => {
    if (spotify) return true;
    try {
      spotify = await deps.connectSpotify();
      return true;
    } catch (e) {
      deps.log("spotify", { step: "token", ...spotifyInfo(e) });
      return false;
    }
  };
  if (source.from === "spotify" && !(await connect())) return stop(fail(502, MSG.failed("Spotify")));

  // 5. Read the source.
  let playlist: ApplePlaylist;
  try {
    playlist = source.from === "apple" ? await deps.readApple(source.url)
      : source.from === "youtube" ? await deps.readYouTube(source.listId)
      : await spotifySongs(source.ids, spotify!, deps, started);
  } catch (e) {
    if (e instanceof AppleError) {
      deps.log("apple", { kind: e.kind, detail: e.detail });
      const msg = e.kind === "not-shared" ? MSG.notShared : e.kind === "empty" ? MSG.empty
        : e.kind === "too-many" ? MSG.tooMany : e.kind === "not-us" ? MSG.notUs
        : e.kind === "not-playlist" ? MSG.notPlaylist : MSG.failed("Apple Music");
      return stop(fail(e.kind === "apple-failed" ? 502 : 422, msg));
    }
    if (e instanceof YouTubeError) {
      deps.log("youtube", { kind: e.kind, detail: e.detail });
      const msg = e.kind === "not-shared" ? MSG.youtubeNotShared : e.kind === "empty" ? MSG.empty
        : e.kind === "too-many" ? MSG.tooMany : e.kind === "not-set-up" ? MSG.youtubeOff : MSG.failed("YouTube");
      return stop(fail(e.kind === "youtube-failed" ? 502 : e.kind === "not-set-up" ? 503 : 422, msg));
    }
    if (e instanceof SpotifyError) {
      deps.log("spotify", { step: "read-songs", ...spotifyInfo(e) });
      return stop(fail(e.status === 404 || e.status === 400 ? 422 : 502, e.status === 404 || e.status === 400 ? MSG.notPlaylist : MSG.failed("Spotify")));
    }
    throw e;
  }
  if (playlist.tracks.length === 0) return stop(fail(422, MSG.empty));
  if (playlist.tracks.length > MAX_TRACKS) return stop(fail(422, MSG.tooMany));
  const total = playlist.tracks.length;
  if (to === "spotify" && !(await connect())) return stop(fail(502, MSG.failed("Spotify")));
  await progress({ total, done: 0 });

  // 6. Match into the destination, 5 searches at a time, each retried once on a timeout or 429.
  //    YouTube Music isn't searched: each song gets a button to its search (ADR 0038).
  const results: Matched[] = new Array(total);
  let done = 0;
  try {
    // ADR 0039: YouTube searches stop for the rest of the link at the cap, without a key, or
    // once the day's quota is gone; those songs keep their search button.
    let ytSearches = 0, ytOff = false;
    const ytButton = (t: AppleTrack): Matched =>
      ({ tier: "search", dest: { id: null, title: t.title, artists: t.artistName, url: youtubeSearchUrl(t.title, t.primaryArtist) } });
    await pool(playlist.tracks, SEARCHES_AT_ONCE, async (t, i) => {
      if (to === "youtube") {
        if (t.kind !== "song" || ytOff || ytSearches >= YOUTUBE_SEARCHES_PER_LINK) {
          results[i] = ytButton(t);
        } else {
          ytSearches++;
          let found: YouTubeCandidate[] | null = null;
          try {
            found = await deps.searchYouTube(t.title, t.primaryArtist);
          } catch (e) {
            if (!(e instanceof YouTubeError)) throw e;
            if (e.kind === "quota" || e.kind === "not-set-up") ytOff = true;
            deps.log("youtube", { step: "search", kind: e.kind, detail: e.detail });
          }
          // A video doesn't say it's explicit, so R2's explicit check is skipped (ADR 0038).
          const r = found ? pickClose({ ...t, explicit: null }, found) : null;
          const c = r && r.tier === "close" ? r.candidate as YouTubeCandidate : null;
          results[i] = c ? { tier: "close", dest: { id: c.id, title: c.name, artists: c.artists.map((a) => a.name).join(", "), url: c.url } } : ytButton(t);
        }
      } else if (t.kind !== "song") {
        results[i] = pickClose(t, []); // a music video: unmatched, no search
      } else if (to === "spotify") {
        results[i] = pickClose(t, (await withRetry(() => spotify!.search(t.title, t.primaryArtist), deps, started)) as SpotifyCandidate[]);
      } else {
        const found = await deps.searchApple(t.title, t.primaryArtist);
        const r = pickClose(t, found);
        const c = r.tier === "close" ? r.candidate as AppleCandidate : null;
        results[i] = c ? { tier: "close", dest: { id: c.id, title: c.name, artists: c.artists.map((a) => a.name).join(", "), url: c.url } }
          : { tier: "unmatched" };
      }
      done++;
      await progress({ done });
    });
  } catch (e) {
    if (e instanceof ITunesError) {
      deps.log("itunes", { status: e.status, detail: e.detail });
      return stop(fail(502, MSG.failed("Apple Music")));
    }
    deps.log("spotify", { step: "search", ...spotifyInfo(e) });
    if (!(e instanceof SpotifyError)) throw e;
    return stop(fail(502, MSG.failed("Spotify")));
  }

  const report = toReport(playlist, results, source.from, to);

  // 7. Save the draft. Zero matched can still be published if the sender adds songs, so the
  // draft is kept either way; `publishable` tells Create whether one tap is enough.
  try {
    await deps.db.saveDraft(buildId, { source_url: source.url, report });
  } catch (e) {
    deps.log("db", { step: "draft", error: String(e) });
    return stop(fail(500, MSG.failed("Crossfade")));
  }
  deps.log("matched", { build_id: buildId, matched: report.matched, total, ms: deps.now() - started });
  return { http: 200, body: { build_id: buildId, report, publishable: report.matched > 0 } };
}

// ---------- searchSongs: the edit screen (ADR 0029) ----------

export async function searchSongs(input: { q?: unknown }, deps: Pick<Deps, "userId" | "connectSpotify" | "log">): Promise<SearchOutcome> {
  if (!deps.userId) return fail(401, MSG.signIn);
  const q = String(input.q ?? "").trim().slice(0, 100);
  if (q === "") return fail(400, MSG.badSearch);
  try {
    const spotify = await deps.connectSpotify();
    const found = await spotify.searchAny(q);
    return { http: 200, body: { songs: found.slice(0, 10).map(toSong) } };
  } catch (e) {
    deps.log("spotify", { step: "search-songs", ...spotifyInfo(e) });
    if (!(e instanceof SpotifyError)) throw e;
    return fail(502, MSG.failed("Spotify"));
  }
}

// ---------- publishLink: R1 steps 8–9 with the sender's edits ----------

export async function publishLink(
  input: { build_id?: unknown; title?: unknown; remove?: unknown; add?: unknown },
  deps: Deps,
): Promise<PublishOutcome> {
  const started = deps.now();
  const owner = deps.userId;
  if (!owner) return fail(401, MSG.signIn);

  // The edits have to make sense before anything is looked up.
  const remove = Array.isArray(input.remove ?? []) ? (input.remove ?? []) as unknown[] : null;
  const add = Array.isArray(input.add ?? []) ? (input.add ?? []) as unknown[] : null;
  if (!remove || !add || add.length > MAX_ADDED || !add.every((id) => typeof id === "string" && TRACK_ID.test(id)) ||
      !remove.every((p) => Number.isInteger(p))) {
    return fail(400, MSG.badEdit);
  }
  if (typeof input.build_id !== "string" || !UUID.test(input.build_id)) return fail(404, MSG.draftGone);
  const buildId = input.build_id;

  // The draft: this sender's own, matched, under an hour old.
  let build: Awaited<ReturnType<Db["getBuild"]>>;
  let madeToday: number;
  try {
    build = await deps.db.getBuild(buildId);
    madeToday = await deps.db.linksSince(owner, started - DAY_MS);
  } catch (e) {
    deps.log("db", { step: "draft-read", error: String(e) });
    return fail(500, MSG.failed("Crossfade"));
  }
  if (!build || build.owner_id !== owner || !build.draft) return fail(404, MSG.draftGone);
  if (build.status === "ok") return fail(409, MSG.alreadyMade);
  if (build.status !== "matched") return fail(404, MSG.draftGone);
  if (started - build.created_at > DRAFT_TTL_MS) return fail(410, MSG.draftExpired);
  if (madeToday >= DAILY_LINKS) return fail(429, MSG.dailyLimit);

  const { report: matched, source_url } = build.draft;
  const positions = new Set(matched.tracks.map((t) => t.position));
  if (!remove.every((p) => positions.has(p as number))) return fail(400, MSG.badEdit);
  const removed = new Set(remove as number[]);
  const from = matched.from ?? "apple", to = matched.to ?? "spotify";

  // ADR 0038: Apple Music and YouTube Music links are a list of buttons, not a playlist on an
  // account, so publishing only saves the link. Songs can be removed, not added (search is Spotify's).
  if (to !== "spotify") {
    if (add.length) return fail(400, MSG.noEditAdd);
    const report = editReport(matched, removed, []);
    if (!report.tracks.some((t) => t.dest)) return fail(422, MSG.nothingLeft);
    const title = linkTitle(input.title, matched.name);
    const code = deps.randomCode();
    try {
      await deps.db.saveLink(toSaved(code, owner, title, source_url, null, report));
    } catch (e) {
      deps.log("db", { step: "save", error: String(e) });
      return fail(500, MSG.failed("Crossfade"));
    }
    await deps.db.updateBuild(buildId, { status: "ok" }).catch((e) => deps.log("db", { step: "progress", error: String(e) }));
    deps.log("built", { build_id: buildId, from, to, matched: report.matched, removed: removed.size, ms: deps.now() - started });
    return { http: 200, body: { code, report, spotify_playlist_id: null } };
  }

  let spotify: SpotifyPort;
  try {
    spotify = await deps.connectSpotify();
  } catch (e) {
    deps.log("spotify", { step: "token", ...spotifyInfo(e) });
    return fail(502, MSG.failed("Spotify"));
  }

  // Each added song is looked up, so the playlist only gets real tracks Spotify plays in the US.
  const added: SongResult[] = new Array(add.length);
  try {
    await pool(add as string[], SEARCHES_AT_ONCE, async (id, i) => {
      added[i] = toSong(await withRetry(() => spotify.getTrack(id), deps, started));
    });
  } catch (e) {
    deps.log("spotify", { step: "get-track", ...spotifyInfo(e) });
    if (e instanceof SpotifyError && e.status === 404) return fail(400, MSG.badEdit);
    if (!(e instanceof SpotifyError)) throw e;
    return fail(502, MSG.failed("Spotify"));
  }

  const report = editReport(matched, removed, added);
  const inPlaylist = report.tracks.filter((t) => t.spotify !== null);
  if (inPlaylist.length === 0) return fail(422, MSG.nothingLeft);
  const title = linkTitle(input.title, matched.name);

  const progress = (status: BuildStatus) =>
    deps.db.updateBuild(buildId, { status }).catch((e) => deps.log("db", { step: "progress", error: String(e) }));

  // 8. The Spotify playlist: kept matches in source order (duplicates included), then added songs.
  const uris = inPlaylist.map((t) => "spotify:track:" + t.spotify!.id);
  let playlistId: string;
  try {
    playlistId = (await withRetry(() => spotify.createPlaylist(title, describe(from, report.matched, report.total)), deps, started)).id;
  } catch (e) {
    deps.log("spotify", { step: "create", ...spotifyInfo(e) });
    if (!(e instanceof SpotifyError)) throw e;
    return fail(502, MSG.failed("Spotify")); // the draft stays matched: Try again can publish it
  }

  const cleanUp = async () => {
    try {
      await spotify.removePlaylist(playlistId);
    } catch (e) {
      deps.log("cleanup-failed", { spotify_playlist_id: playlistId, ...spotifyInfo(e) }); // remove by hand
    }
  };

  try {
    await withRetry(() => spotify.addTracks(playlistId, uris), deps, started);
  } catch (e) {
    deps.log("spotify", { step: "add", ...spotifyInfo(e) });
    await cleanUp();
    return fail(502, MSG.failed(e instanceof SpotifyError ? "Spotify" : "Crossfade"));
  }

  // 9. Save the link and its tracks, then answer.
  const code = deps.randomCode();
  try {
    await deps.db.saveLink(toSaved(code, owner, title, source_url, playlistId, report));
  } catch (e) {
    deps.log("db", { step: "save", error: String(e) });
    await cleanUp();
    return fail(500, MSG.failed("Crossfade"));
  }
  await progress("ok");
  deps.log("built", { build_id: buildId, matched: report.matched, added: added.length, removed: removed.size, ms: deps.now() - started });
  return { http: 200, body: { code, report, spotify_playlist_id: playlistId } };
}

// ---------- deleteLink: remove a sent link and its Spotify playlist (ADR 0040) ----------

// The database first, so the friend's page says "removed" even if Spotify then fails; then
// the playlist is unfollowed (Spotify's only delete). spotify_removed: true, false (still on
// Spotify, logged to remove by hand), or null (an Apple Music or YouTube Music link has none).
export async function deleteLink(input: { code?: unknown }, deps: Deps): Promise<DeleteOutcome> {
  const started = deps.now();
  const owner = deps.userId;
  if (!owner) return fail(401, MSG.signIn);
  if (typeof input.code !== "string" || !/^[A-Za-z0-9]{10}$/.test(input.code)) return fail(404, MSG.linkGone);
  const code = input.code;

  let link: Awaited<ReturnType<Db["getLink"]>>;
  try {
    link = await deps.db.getLink(code);
  } catch (e) {
    deps.log("db", { step: "delete-read", error: String(e) });
    return fail(500, MSG.failed("Crossfade"));
  }
  if (!link || link.deleted || link.owner_id !== owner) return fail(404, MSG.linkGone);

  try {
    await deps.db.markDeleted(code);
  } catch (e) {
    deps.log("db", { step: "delete", error: String(e) });
    return fail(500, MSG.failed("Crossfade"));
  }

  let removed: boolean | null = null;
  if (link.destination === "spotify" && link.spotify_playlist_id) {
    try {
      const spotify = await deps.connectSpotify();
      await withRetry(() => spotify.removePlaylist(link!.spotify_playlist_id!), deps, started);
      removed = true;
    } catch (e) {
      removed = false;
      deps.log("cleanup-failed", { code, spotify_playlist_id: link.spotify_playlist_id, ...spotifyInfo(e) }); // remove by hand
    }
  }
  deps.log("deleted", { code, spotify_removed: removed, ms: deps.now() - started });
  return { http: 200, body: { deleted: true, spotify_removed: removed } };
}

// ---------- editLink: change a link that's already been sent (ADR 0032) ----------

export async function editLink(input: { code?: unknown; remove?: unknown; add?: unknown }, deps: Deps): Promise<EditOutcome> {
  const started = deps.now();
  const owner = deps.userId;
  if (!owner) return fail(401, MSG.signIn);

  const remove = Array.isArray(input.remove ?? []) ? (input.remove ?? []) as unknown[] : null;
  const add = Array.isArray(input.add ?? []) ? (input.add ?? []) as unknown[] : null;
  if (!remove || !add || add.length > MAX_ADDED || !add.every((id) => typeof id === "string" && TRACK_ID.test(id)) ||
      !remove.every((p) => Number.isInteger(p))) {
    return fail(400, MSG.badEdit);
  }
  if (remove.length === 0 && add.length === 0) return fail(400, MSG.noChange);
  if (typeof input.code !== "string" || !/^[A-Za-z0-9]{10}$/.test(input.code)) return fail(404, MSG.linkGone);
  const code = input.code;

  let link: Awaited<ReturnType<Db["getLink"]>>;
  try {
    link = await deps.db.getLink(code);
  } catch (e) {
    deps.log("db", { step: "edit-read", error: String(e) });
    return fail(500, MSG.failed("Crossfade"));
  }
  // Someone else's link looks the same as no link, so codes can't be probed.
  if (!link || link.deleted || link.owner_id !== owner) return fail(404, MSG.linkGone);
  const positions = new Set(link.tracks.map((t) => t.position));
  if (!remove.every((p) => positions.has(p as number))) return fail(400, MSG.badEdit);
  const removed = new Set(remove as number[]);

  // ADR 0038: an Apple Music or YouTube Music link has no playlist to change, only its rows.
  if (link.destination !== "spotify") {
    if (add.length) return fail(400, MSG.noEditAdd);
    const rows = link.tracks.filter((t) => !removed.has(t.position)).map((t, i) => ({ ...t, position: i }));
    const usable = rows.filter((t) => t.dest_url).length;
    if (usable === 0) return fail(422, MSG.nothingLeft);
    try {
      await deps.db.replaceLinkTracks(code, rows, rows.length, usable);
    } catch (e) {
      deps.log("db", { step: "edit-save", error: String(e) });
      return fail(500, MSG.failed("Crossfade"));
    }
    deps.log("edited", { code, removed: removed.size, added: 0, ms: deps.now() - started });
    return { http: 200, body: { code, tracks: rows } };
  }

  let spotify: SpotifyPort;
  try {
    spotify = await deps.connectSpotify();
  } catch (e) {
    deps.log("spotify", { step: "token", ...spotifyInfo(e) });
    return fail(502, MSG.failed("Spotify"));
  }

  const added: SongResult[] = new Array(add.length);
  try {
    await pool(add as string[], SEARCHES_AT_ONCE, async (id, i) => {
      added[i] = toSong(await withRetry(() => spotify.getTrack(id), deps, started));
    });
  } catch (e) {
    deps.log("spotify", { step: "get-track", ...spotifyInfo(e) });
    if (e instanceof SpotifyError && e.status === 404) return fail(400, MSG.badEdit);
    if (!(e instanceof SpotifyError)) throw e;
    return fail(502, MSG.failed("Spotify"));
  }

  // Kept rows in their order, then the added songs; positions renumbered from 0.
  const rows: SavedLink["tracks"] = [
    ...link.tracks.filter((t) => !removed.has(t.position)),
    ...added.map((s) => ({
      position: 0, source_title: s.title, source_artist: s.artists, isrc: null, tier: "added" as Tier,
      spotify_track_id: s.id, spotify_title: s.title, spotify_artists: s.artists,
      artwork_url: s.artwork, duration_ms: s.duration_ms, near_track_id: null, near_title: null, near_artists: null,
      dest_id: null, dest_url: null, dest_title: null, dest_artists: null,
    })),
  ].map((t, i) => ({ ...t, position: i }));
  const uris = rows.filter((t) => t.spotify_track_id).map((t) => "spotify:track:" + t.spotify_track_id);
  if (uris.length === 0) return fail(422, MSG.nothingLeft);
  const before = link.tracks.filter((t) => t.spotify_track_id).map((t) => "spotify:track:" + t.spotify_track_id);

  // Spotify first: if it refuses, nothing has changed anywhere.
  try {
    await withRetry(() => spotify.replaceTracks(link!.spotify_playlist_id!, uris), deps, started);
  } catch (e) {
    deps.log("spotify", { step: "replace", ...spotifyInfo(e) });
    if (!(e instanceof SpotifyError)) throw e;
    return fail(502, MSG.failed("Spotify"));
  }

  // Then the rows, in one transaction. If that fails, put the playlist back as it was.
  try {
    await deps.db.replaceLinkTracks(code, rows, rows.length, uris.length);
  } catch (e) {
    deps.log("db", { step: "edit-save", error: String(e) });
    try {
      await spotify.replaceTracks(link.spotify_playlist_id!, before);
    } catch (e2) {
      deps.log("revert-failed", { code, spotify_playlist_id: link.spotify_playlist_id, ...spotifyInfo(e2) }); // fix by hand
    }
    return fail(500, MSG.failed("Crossfade"));
  }
  deps.log("edited", { code, removed: removed.size, added: added.length, ms: deps.now() - started });
  return { http: 200, body: { code, tracks: rows } };
}

// ---------- createLink: match, then publish with no edits ----------

export async function createLink(input: { link?: unknown; build_id?: unknown; title?: unknown; to?: unknown }, deps: Deps): Promise<LinkOutcome> {
  const m = await matchPlaylist(input, deps);
  if (m.http !== 200 || "error" in m.body) return m as LinkOutcome;
  // R1: zero matched shows the report, creates nothing and issues no link.
  if (!m.body.publishable) {
    await deps.db.updateBuild(m.body.build_id, { status: "failed" }).catch(() => {});
    return { http: 200, body: { code: null, report: m.body.report } };
  }
  const p = await publishLink({ build_id: m.body.build_id, title: input.title }, deps);
  return p.http === 200 && "code" in p.body ? { http: 200, body: { code: p.body.code, report: p.body.report } } : p as LinkOutcome;
}

// ---------- helpers ----------

// A timeout (status 0) or a 429 gets one more try: after Retry-After for a 429, at once for
// a timeout, and only if waiting wouldn't carry the build past GIVE_UP_AFTER_MS.
async function withRetry<T>(fn: () => Promise<T>, deps: Pick<Deps, "now" | "sleep">, started: number): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (!(e instanceof SpotifyError) || (e.status !== 429 && e.status !== 0)) throw e;
    const waitMs = e.status === 429 ? (e.retryAfterS ?? 1) * 1000 : 0;
    if (deps.now() - started + waitMs > GIVE_UP_AFTER_MS) throw e;
    if (waitMs > 0) await deps.sleep(waitMs);
    return await fn();
  }
}

// Runs fn over items with at most `size` running at once. The first failure rejects.
async function pool<T>(items: T[], size: number, fn: (item: T, i: number) => Promise<void>): Promise<void> {
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < items.length) {
      const i = next++;
      try { await fn(items[i], i); } catch (e) { failed = true; throw e; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
}

const brief = (c: { id: string; name: string; artists: { name: string }[] }) =>
  ({ id: c.id, title: c.name, artists: c.artists.map((a) => a.name).join(", ") });

// Spotify's album art nearest 300 px, only from its image CDN (ADR 0029 extends ADR 0025).
function spotifyArt(c: SpotifyCandidateRaw): string | null {
  const imgs = (c.album?.images ?? []).filter((i) => typeof i?.url === "string" && /^https:\/\/i\.scdn\.co\//.test(i.url));
  if (!imgs.length) return null;
  return imgs.reduce((a, b) => (Math.abs((b.width ?? 300) - 300) < Math.abs((a.width ?? 300) - 300) ? b : a)).url;
}

function toSong(c: SpotifyCandidateRaw): SongResult {
  return { ...brief(c), artwork: spotifyArt(c), duration_ms: typeof c.duration_ms === "number" ? c.duration_ms : null, explicit: c.explicit === true };
}

// One song's result: a Spotify match (R2, with ADR 0026's near version), or a song on Apple
// Music / a YouTube Music search button (ADR 0038).
type Matched = ReturnType<typeof pickClose> | { tier: "close" | "search"; dest: NonNullable<ReportRow["dest"]> } | { tier: "unmatched" };

// ADR 0038: songs copied from Spotify, looked up one by one, in the order they were pasted.
async function spotifySongs(ids: string[], spotify: SpotifyPort, deps: Deps, started: number): Promise<ApplePlaylist> {
  const raw: SpotifyCandidateRaw[] = new Array(ids.length);
  await pool(ids, SEARCHES_AT_ONCE, async (id, i) => { raw[i] = await withRetry(() => spotify.getTrack(id), deps, started); });
  const tracks: AppleTrack[] = raw.map((c, i) => ({
    position: i + 1, appleId: null, kind: "song", title: c.name, artistName: c.artists.map((a) => a.name).join(", "),
    primaryArtist: c.artists[0]?.name ?? "", durationMs: typeof c.duration_ms === "number" ? c.duration_ms : null,
    explicit: c.explicit === true, artworkUrl: spotifyArt(c),
  }));
  return { id: "spotify-songs", name: "Songs from Spotify", trackCount: tracks.length, owner: null, artworkUrl: tracks[0]?.artworkUrl ?? null, tracks };
}

function toReport(p: ApplePlaylist, results: Matched[], from: Service, to: Service): Report {
  const tracks = p.tracks.map((t: AppleTrack, i): ReportRow => {
    const r = results[i];
    const spotifyMatch = "candidate" in r && r.tier === "close" && to === "spotify" ? brief(r.candidate) : null;
    return {
      position: t.position,
      title: t.title,
      artist: t.artistName,
      tier: r.tier,
      spotify: spotifyMatch,
      artwork: t.artworkUrl ?? null,
      duration_ms: t.durationMs,
      near: r.tier === "unmatched" && "near" in r && r.near ? brief(r.near) : null,
      dest: "dest" in r ? r.dest : null,
    };
  });
  return { from, to, name: p.name, owner: p.owner ?? null, artwork: p.artworkUrl ?? null, matched: tracks.filter((t) => t.tier !== "unmatched").length, total: tracks.length, tracks };
}

// The draft with the sender's edits: removed rows dropped, added songs after the rest.
// matched / total count the Apple rows that are left (R3's "Matched X of N").
function editReport(draft: Report, removed: Set<number>, added: SongResult[]): Report {
  const kept = draft.tracks.filter((t) => !removed.has(t.position));
  const last = draft.tracks.reduce((m, t) => Math.max(m, t.position), 0);
  const extra = added.map((s, i): ReportRow => ({
    position: last + 1 + i, title: s.title, artist: s.artists, tier: "added",
    spotify: { id: s.id, title: s.title, artists: s.artists }, artwork: s.artwork, duration_ms: s.duration_ms, near: null,
  }));
  return { ...draft, matched: kept.filter((t) => t.tier !== "unmatched").length, total: kept.length, tracks: [...kept, ...extra] };
}

function toSaved(code: string, ownerId: string, title: string, url: string, playlistId: string | null, report: Report): SavedLink {
  return {
    code,
    owner_id: ownerId,
    title,
    source_url: url,
    name: playlistName(report.name),
    source: report.from ?? "apple",
    destination: report.to ?? "spotify",
    spotify_playlist_id: playlistId,
    owner: report.owner,
    artwork_url: report.artwork,
    track_count: report.tracks.length,
    matched_count: report.tracks.filter((t) => t.spotify !== null || !!t.dest).length,
    tracks: report.tracks.map((row, i) => ({
      position: i,
      source_title: row.title,
      source_artist: row.artist,
      isrc: null,
      tier: row.tier,
      spotify_track_id: row.spotify?.id ?? null,
      spotify_title: row.spotify?.title ?? null,
      spotify_artists: row.spotify?.artists ?? null,
      artwork_url: row.artwork,
      duration_ms: row.duration_ms,
      near_track_id: row.near?.id ?? null,
      near_title: row.near?.title ?? null,
      near_artists: row.near?.artists ?? null,
      dest_id: row.dest?.id ?? null,
      dest_url: row.dest?.url ?? null,
      dest_title: row.dest?.title ?? null,
      dest_artists: row.dest?.artists ?? null,
    })),
  };
}

function spotifyInfo(e: unknown): Record<string, unknown> {
  return e instanceof SpotifyError ? { status: e.status, body: e.body } : { error: String(e) };
}
