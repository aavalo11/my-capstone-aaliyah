// PRD R2's close-match rule, as plain functions with no network calls (architecture §2,
// step 6). create-link searches Spotify with closeQuery(), then hands the results to
// pickClose(). The exact tier never fires in v1: the share page has no ISRCs (ADR 0012).

import type { AppleTrack } from "./apple.ts";
import { trackQuery } from "./spotify.ts";

export const MAX_DURATION_GAP_MS = 3000; // inclusive
export const CANDIDATES_CHECKED = 10; // "of the first 10 results"

// The fields R2 reads from a Spotify search result.
export type SpotifyCandidate = {
  id: string;
  uri?: string;
  name: string;
  artists: { name: string }[];
  duration_ms: number;
  explicit: boolean;
};

export type MatchResult =
  | { tier: "close"; candidate: SpotifyCandidate }
  | { tier: "unmatched"; reason: string; near?: SpotifyCandidate }; // near: ADR 0026

// A feature segment's first word must be exactly one of these (after lowercasing).
const FEATURE_WORDS = new Set(["feat", "feat.", "ft", "ft.", "with"]);
const isFeature = (inner: string) => FEATURE_WORDS.has(inner.trim().split(/\s+/)[0] ?? "");

// R2 title normalization. Lowercase, drop feature segments, keep only letters, digits and
// spaces in any script, collapse spaces, trim. Never drops remix / live / sped up / etc.
// NFC comes first, so an "é" stored as e + accent mark isn't turned into "e", and any
// whitespace (tab, no-break space) counts as a space (PRD R2, changed 2026-11-05).
export function normalizeTitle(title: string): string {
  let t = String(title ?? "").normalize("NFC").toLowerCase().replace(/\s/g, " ");
  t = t.replace(/\(([^()]*)\)|\[([^[\]]*)\]/g, (seg, p, b) => (isFeature(p ?? b) ? " " : seg));
  const dash = t.indexOf(" - ");
  if (dash !== -1 && isFeature(t.slice(dash + 3))) t = t.slice(0, dash);
  return t.replace(/[^\p{L}\p{N} ]/gu, "").replace(/ +/g, " ").trim();
}

const sameName = (a: string, b: string) =>
  a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();

// Why one candidate fails R2's close rule, or null when it passes. The reason is for the
// §8 benchmark and the logs. Sender and recipient only ever see `Not found on Spotify (US)`.
export function closeMismatch(source: AppleTrack, c: SpotifyCandidate): string | null {
  if (normalizeTitle(source.title) !== normalizeTitle(c.name)) return "title";
  if (!c.artists?.some((a) => sameName(a.name ?? "", source.primaryArtist))) return "artist";
  if (source.durationMs === null || typeof c.duration_ms !== "number") return "duration missing";
  if (Math.abs(source.durationMs - c.duration_ms) > MAX_DURATION_GAP_MS) return "duration";
  // A YouTube video doesn't say whether it's explicit, so there's nothing to compare (ADR 0038).
  if (source.explicit !== null && source.explicit !== (c.explicit === true)) return "explicit";
  return null;
}

// R2 steps 2–3: of the first 10 candidates that pass every check, the one closest in length
// to the source, ties to the earlier result (ADR 0024); else unmatched. Anything that isn't
// a song (a music video) is unmatched without looking at candidates.
export function pickClose(source: AppleTrack, candidates: SpotifyCandidate[]): MatchResult {
  if (source.kind !== "song") return { tier: "unmatched", reason: "not a song (" + source.kind + ")" };
  const checked = (candidates ?? []).slice(0, CANDIDATES_CHECKED);
  if (checked.length === 0) return { tier: "unmatched", reason: "no results" };
  const reasons: string[] = [];
  let best: SpotifyCandidate | null = null;
  let bestGap = Infinity;
  for (const c of checked) {
    const why = closeMismatch(source, c);
    if (why !== null) { reasons.push(why); continue; }
    const gap = Math.abs((source.durationMs as number) - c.duration_ms); // both numbers once it passes
    if (gap < bestGap) { best = c; bestGap = gap; } // strict <, so a tie keeps the earlier one
  }
  if (best) return { tier: "close", candidate: best };
  const near = nearVersion(source, checked);
  return { tier: "unmatched", reason: "no candidate passed (" + reasons.join(", ") + ")", ...(near ? { near } : {}) };
}

// ADR 0026: for an unmatched song, Spotify's nearest version, shown as a link and never put
// in the playlist. Same primary artist; normalized title equal to the source's, or starting
// with it and a space ("… - Radio Edit"). The closest length wins, ties to the earlier one.
export function nearVersion(source: AppleTrack, candidates: SpotifyCandidate[]): SpotifyCandidate | null {
  const want = normalizeTitle(source.title);
  if (want === "") return null;
  let best: SpotifyCandidate | null = null;
  let bestGap = Infinity;
  for (const c of (candidates ?? []).slice(0, CANDIDATES_CHECKED)) {
    const got = normalizeTitle(c.name);
    if (got !== want && !got.startsWith(want + " ")) continue;
    if (!c.artists?.some((a) => sameName(a.name ?? "", source.primaryArtist))) continue;
    const gap = source.durationMs === null || typeof c.duration_ms !== "number"
      ? Number.MAX_SAFE_INTEGER : Math.abs(source.durationMs - c.duration_ms);
    if (gap < bestGap) { best = c; bestGap = gap; }
  }
  return best;
}

// R2 step 2's search for one source track. The format lives in spotify.ts (trackQuery).
export function closeQuery(source: AppleTrack): string {
  return trackQuery(source.title, source.primaryArtist);
}
