// Where a playlist comes from and where it goes (ADR 0038). Plain functions, no network.
//
//   Apple Music playlist link        → read Apple's share page (apple.ts, ADR 0012)
//   YouTube / YouTube Music playlist → the YouTube Data API with a key (youtube.ts)
//   Songs copied from Spotify        → each song's link, looked up one by one (spotify.ts)
//
// A Spotify *playlist* link can't be read: Spotify's 2026 rules let an app read only playlists
// it owns (checked 2026-12-02: 401/403 with both Crossfade's app and user tokens).

import { AppleError, parseAppleLink } from "./apple.ts";

export type Service = "apple" | "spotify" | "youtube";
export const SERVICES: Service[] = ["spotify", "apple", "youtube"];
export const SERVICE_NAME: Record<Service, string> = { apple: "Apple Music", spotify: "Spotify", youtube: "YouTube Music" };

export type Source =
  | { from: "apple"; url: string }
  | { from: "youtube"; listId: string; url: string }
  | { from: "spotify"; ids: string[]; url: string };

export type SourceErrorKind = "spotify-playlist" | "not-link" | "not-us" | "too-many";
export class SourceError extends Error {
  kind: SourceErrorKind;
  constructor(kind: SourceErrorKind) {
    super("source-" + kind);
    this.name = "SourceError";
    this.kind = kind;
  }
}

export const MAX_SONGS = 100; // the same cap as an Apple playlist (R1)

const SPOTIFY_TRACK = /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/|spotify:track:)([A-Za-z0-9]{22})/g;
const SPOTIFY_PLAYLIST = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:playlist|album)\/|spotify:(?:playlist|album):/;
const YT_LIST = /^[A-Za-z0-9_-]{10,64}$/;

// What the sender pasted: one Apple or YouTube playlist link, or any number of Spotify song
// links (Spotify's "Copy" on selected songs gives one link per line).
export function parseSource(text: string): Source {
  const raw = String(text ?? "").trim();
  const ids = [...raw.matchAll(SPOTIFY_TRACK)].map((m) => m[1]);
  if (ids.length) {
    if (ids.length > MAX_SONGS) throw new SourceError("too-many");
    return { from: "spotify", ids, url: "spotify:tracks:" + ids.join(",") };
  }
  if (SPOTIFY_PLAYLIST.test(raw)) throw new SourceError("spotify-playlist");
  let u: URL;
  try { u = new URL(raw.split(/\s+/)[0]); } catch { throw new SourceError("not-link"); }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "music.apple.com") {
    try {
      return { from: "apple", url: parseAppleLink(raw).url };
    } catch (e) {
      if (e instanceof AppleError && e.kind === "not-us") throw new SourceError("not-us");
      throw new SourceError("not-link");
    }
  }
  if (host === "youtube.com" || host === "music.youtube.com" || host === "youtu.be") {
    const listId = u.searchParams.get("list") ?? "";
    if (!YT_LIST.test(listId)) throw new SourceError("not-link");
    return { from: "youtube", listId, url: "https://music.youtube.com/playlist?list=" + listId };
  }
  throw new SourceError("not-link");
}

// Where it can go: anywhere but where it came from. Spotify is the default (the original job).
export function parseDestination(to: unknown, from: Service): Service | null {
  const t = to === undefined || to === null || to === "" ? "spotify" : to;
  return SERVICES.includes(t as Service) && t !== from ? t as Service : null;
}

// A video title as a song. YouTube Music's "Artist - Topic" channels carry the clean title;
// other videos are usually "Artist - Title (Official Video)".
const VIDEO_TAGS = /\s*[([](?:official\s+)?(?:music\s+|lyric\s+)?(?:video|audio|visuali[sz]er|lyrics?|hd|hq|4k|mv)[)\]]\s*/gi;
export function songFromVideo(videoTitle: string, channel: string): { title: string; artist: string } {
  const title = String(videoTitle ?? "").replace(VIDEO_TAGS, " ").replace(/\s+/g, " ").trim();
  const ch = String(channel ?? "").trim();
  if (/ - Topic$/.test(ch)) return { title, artist: ch.replace(/ - Topic$/, "") };
  const dash = title.indexOf(" - ");
  if (dash > 0) return { artist: title.slice(0, dash).trim(), title: title.slice(dash + 3).trim() };
  return { title, artist: ch.replace(/VEVO$/i, "").trim() };
}

// The friend's button for a song on YouTube Music: its search, since matching there would cost
// 100 of the API's 10,000 daily units per song (ADR 0038).
export function youtubeSearchUrl(title: string, artist: string): string {
  return "https://music.youtube.com/search?q=" + encodeURIComponent((title + " " + artist).trim());
}

// ISO 8601 "PT3M25S" → milliseconds, or null.
export function isoDurationMs(iso: string): number | null {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(String(iso ?? ""));
  if (!m) return null;
  return ((+(m[1] ?? 0) * 60 + +(m[2] ?? 0)) * 60 + +(m[3] ?? 0)) * 1000;
}
