// YouTube and YouTube Music playlists as a source (ADR 0038), through the YouTube Data API with
// Crossfade's key. Reading is cheap: 1 unit per 50 songs, plus 1 per 50 for their lengths, out
// of 10,000 a day. The playlist must be public or unlisted. Returns the same shape as apple.ts.

import type { ApplePlaylist, AppleTrack } from "./apple.ts";
import { MAX_SONGS, isoDurationMs, songFromVideo } from "./sources.ts";

// quota: the day's 10,000 units are used up (searches are 100 each, ADR 0039).
export type YouTubeErrorKind = "not-shared" | "empty" | "too-many" | "youtube-failed" | "not-set-up" | "quota";
export class YouTubeError extends Error {
  kind: YouTubeErrorKind;
  detail: string;
  constructor(kind: YouTubeErrorKind, detail = "") {
    super("youtube-" + kind + (detail ? ": " + detail : ""));
    this.name = "YouTubeError";
    this.kind = kind;
    this.detail = detail;
  }
}

const API = "https://www.googleapis.com/youtube/v3/";

async function get(path: string, key: string): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(API + path + "&key=" + encodeURIComponent(key), { signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    throw new YouTubeError("youtube-failed", String(e));
  }
  const body = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (res.status === 404) throw new YouTubeError("not-shared", "404");
  if (res.status === 403 && /quotaExceeded|dailyLimitExceeded|rateLimitExceeded/.test(JSON.stringify(body))) throw new YouTubeError("quota", "403");
  if (!res.ok) throw new YouTubeError("youtube-failed", res.status + " " + JSON.stringify(body).slice(0, 200));
  return body;
}

type Thumbs = Record<string, { url?: string; width?: number }> | undefined;
// The thumbnail nearest 300 px, only from YouTube's image CDN.
function thumb(t: Thumbs): string | null {
  const all = Object.values(t ?? {}).filter((x) => typeof x?.url === "string" && /^https:\/\/i\d?\.ytimg\.com\//.test(x.url!));
  if (!all.length) return null;
  return all.reduce((a, b) => (Math.abs((b.width ?? 300) - 300) < Math.abs((a.width ?? 300) - 300) ? b : a)).url!;
}

// Search results come back with HTML entities in titles ("Don&#39;t").
export function unescapeHtml(s: string): string {
  return String(s ?? "").replace(/&(#\d+|#x[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k[0] === "#") {
      const n = k[1] === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[k] ?? m;
  });
}

// A video found for a song (ADR 0039), in the shape R2's close rule reads.
export type YouTubeCandidate = { id: string; name: string; artists: { name: string }[]; duration_ms: number; explicit: boolean; url: string };
export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

// One song: 5 music videos (100 units), then their lengths (1 unit). Each title is read the
// way a playlist's is (songFromVideo), so "SZA - Topic" uploads give a clean title and artist.
export async function searchYouTube(title: string, artist: string, key: string): Promise<YouTubeCandidate[]> {
  if (!key) throw new YouTubeError("not-set-up");
  const q = (title + " " + artist).trim();
  const found = await get("search?part=snippet&type=video&videoCategoryId=10&maxResults=5&q=" + encodeURIComponent(q), key) as
    { items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string } }[] };
  const hits = (found.items ?? []).filter((i) => VIDEO_ID.test(i.id?.videoId ?? ""));
  if (!hits.length) return [];
  const got = await get("videos?part=contentDetails&id=" + hits.map((h) => h.id!.videoId).join(","), key) as
    { items?: { id: string; contentDetails?: { duration?: string } }[] };
  const len = new Map((got.items ?? []).map((v) => [v.id, isoDurationMs(v.contentDetails?.duration ?? "")]));
  return hits.map((h) => {
    const id = h.id!.videoId!;
    const s = songFromVideo(unescapeHtml(h.snippet?.title ?? ""), unescapeHtml(h.snippet?.channelTitle ?? ""));
    return { id, name: s.title, artists: [{ name: s.artist }], duration_ms: len.get(id) ?? NaN, explicit: false,
      url: "https://music.youtube.com/watch?v=" + id };
  });
}

export async function readYouTube(listId: string, key: string): Promise<ApplePlaylist> {
  if (!key) throw new YouTubeError("not-set-up");
  const meta = await get("playlists?part=snippet&id=" + encodeURIComponent(listId), key) as
    { items?: { snippet?: { title?: string; channelTitle?: string; thumbnails?: Thumbs } }[] };
  const pl = meta.items?.[0]?.snippet;
  if (!pl) throw new YouTubeError("not-shared", "no playlist");

  type Item = { snippet?: { title?: string; videoOwnerChannelTitle?: string; thumbnails?: Thumbs }; contentDetails?: { videoId?: string } };
  const items: Item[] = [];
  let page = "";
  do {
    const got = await get("playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=" + encodeURIComponent(listId) +
      (page ? "&pageToken=" + encodeURIComponent(page) : ""), key) as { items?: Item[]; nextPageToken?: string };
    items.push(...(got.items ?? []));
    page = got.nextPageToken ?? "";
    if (items.length > MAX_SONGS) throw new YouTubeError("too-many");
  } while (page);
  // Deleted and private videos have no owner; they're left out, as YouTube itself does.
  const videos = items.filter((i) => i.contentDetails?.videoId && i.snippet?.videoOwnerChannelTitle);
  if (!videos.length) throw new YouTubeError("empty");

  const lengths = new Map<string, number | null>();
  for (let i = 0; i < videos.length; i += 50) {
    const ids = videos.slice(i, i + 50).map((v) => v.contentDetails!.videoId!).join(",");
    const got = await get("videos?part=contentDetails&id=" + ids, key) as { items?: { id: string; contentDetails?: { duration?: string } }[] };
    for (const v of got.items ?? []) lengths.set(v.id, isoDurationMs(v.contentDetails?.duration ?? ""));
  }

  const tracks: AppleTrack[] = videos.map((v, i) => {
    const s = songFromVideo(v.snippet!.title ?? "", v.snippet!.videoOwnerChannelTitle ?? "");
    return {
      position: i + 1, appleId: null, kind: "song", title: s.title, artistName: s.artist, primaryArtist: s.artist,
      durationMs: lengths.get(v.contentDetails!.videoId!) ?? null,
      explicit: null, // YouTube doesn't say; R2's explicit check is skipped (ADR 0038)
      artworkUrl: thumb(v.snippet!.thumbnails),
    };
  });
  return { id: listId, name: pl.title ?? "", trackCount: tracks.length, owner: pl.channelTitle ?? null, artworkUrl: thumb(pl.thumbnails), tracks };
}
