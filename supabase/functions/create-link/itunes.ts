// Apple Music as a destination (ADR 0038): Apple's free iTunes Search API, no key. Each song is
// searched, and R2's close rule (match.ts) picks the result; the friend gets that song's Apple
// Music page. Checked 2026-12-02: 30 searches in 5 s, none refused.

import type { SpotifyCandidate } from "./match.ts";

export class ITunesError extends Error {
  status: number;
  detail: string;
  constructor(status: number, detail: string) {
    super("itunes " + status + " " + detail);
    this.name = "ITunesError";
    this.status = status;
    this.detail = detail;
  }
}

// A search result in the shape R2 reads, plus where it opens and its cover.
export type AppleCandidate = SpotifyCandidate & { url: string; artwork: string | null };

type Raw = {
  trackId?: number; trackName?: string; artistName?: string; trackTimeMillis?: number;
  trackExplicitness?: string; trackViewUrl?: string; artworkUrl100?: string; kind?: string;
};

// "SZA & Kendrick Lamar", "A, B & C", "A feat. B" → each name, so R2's primary-artist check works.
export function splitArtists(s: string): { name: string }[] {
  return String(s ?? "").split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\bx\b)\s*/i).map((n) => n.trim()).filter(Boolean).map((name) => ({ name }));
}

export function toCandidate(r: Raw): AppleCandidate | null {
  if (r.kind !== "song" || !r.trackId || !r.trackName || !r.trackViewUrl) return null;
  const url = r.trackViewUrl.replace(/([?&])uo=\d+&?/, "$1").replace(/[?&]$/, "");
  if (!/^https:\/\/music\.apple\.com\//.test(url)) return null;
  const art = typeof r.artworkUrl100 === "string" && /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//.test(r.artworkUrl100)
    ? r.artworkUrl100.replace(/100x100bb/, "300x300bb") : null;
  return {
    id: String(r.trackId), name: r.trackName, artists: splitArtists(r.artistName ?? ""),
    duration_ms: typeof r.trackTimeMillis === "number" ? r.trackTimeMillis : NaN,
    explicit: r.trackExplicitness === "explicit", url, artwork: art,
  };
}

export async function searchITunes(title: string, artist: string): Promise<AppleCandidate[]> {
  const term = (title + " " + artist).trim();
  let res: Response;
  try {
    res = await fetch("https://itunes.apple.com/search?media=music&entity=song&country=US&limit=10&term=" + encodeURIComponent(term),
      { signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    throw new ITunesError(0, String(e));
  }
  if (!res.ok) throw new ITunesError(res.status, (await res.text().catch(() => "")).slice(0, 200));
  const body = await res.json().catch(() => ({})) as { results?: Raw[] };
  return (body.results ?? []).map(toCandidate).filter((c): c is AppleCandidate => c !== null);
}
