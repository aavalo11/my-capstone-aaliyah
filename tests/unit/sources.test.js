// Unit tests for ADR 0038's plain helpers: what was pasted (sources.ts), YouTube video titles
// as songs, and iTunes results as Apple Music candidates (itunes.ts). No network.
const { test } = require("node:test");
const assert = require("node:assert/strict");

const load = async () => ({
  ...(await import("../../supabase/functions/create-link/sources.ts")),
  ...(await import("../../supabase/functions/create-link/itunes.ts")),
});
const ID = (n) => String(n).padStart(22, "a"); // a Spotify id is 22 letters and digits

test("Spotify songs copied from the app: one link per line, in order, any of Spotify's spellings", async () => {
  const { parseSource } = await load();
  const pasted = [
    "https://open.spotify.com/track/" + ID(1) + "?si=abc",
    "https://open.spotify.com/intl-de/track/" + ID(2),
    "spotify:track:" + ID(3),
  ].join("\n");
  assert.deepEqual(parseSource(pasted), { from: "spotify", ids: [ID(1), ID(2), ID(3)], url: "spotify:tracks:" + [ID(1), ID(2), ID(3)].join(",") });
});

test("Apple and YouTube playlist links", async () => {
  const { parseSource } = await load();
  assert.equal(parseSource("https://music.apple.com/us/playlist/x/pl.u-LdbqEzvu2jzpe8D").from, "apple");
  for (const link of ["https://music.youtube.com/playlist?list=PLabc1234567", "https://www.youtube.com/playlist?list=PLabc1234567",
    "https://m.youtube.com/watch?v=x&list=PLabc1234567"]) {
    assert.deepEqual(parseSource(link), { from: "youtube", listId: "PLabc1234567", url: "https://music.youtube.com/playlist?list=PLabc1234567" }, link);
  }
});

test("Negative: what can't be read gets its own kind", async () => {
  const { parseSource, SourceError } = await load();
  const kind = (t) => { try { parseSource(t); return "ok"; } catch (e) { assert.ok(e instanceof SourceError); return e.kind; } };
  assert.equal(kind("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M"), "spotify-playlist");
  assert.equal(kind("spotify:album:4tZwfgrHOc3mvqYlEYSvVi"), "spotify-playlist");
  assert.equal(kind("https://music.apple.com/gb/playlist/x/pl.u-8aAVZ"), "not-us");
  assert.equal(kind("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "not-link");
  assert.equal(kind("https://www.youtube.com/playlist?list=<script>"), "not-link");
  assert.equal(kind("https://evil.example/playlist?list=PLabc1234567"), "not-link");
  assert.equal(kind("not a link"), "not-link");
  assert.equal(kind(""), "not-link");
  assert.equal(kind(Array.from({ length: 101 }, (_, i) => "spotify:track:" + ID(i)).join("\n")), "too-many");
});

test("the destination defaults to Spotify and is never where it came from", async () => {
  const { parseDestination } = await load();
  assert.equal(parseDestination(undefined, "apple"), "spotify");
  assert.equal(parseDestination("", "youtube"), "spotify");
  assert.equal(parseDestination("apple", "spotify"), "apple");
  assert.equal(parseDestination("youtube", "apple"), "youtube");
  assert.equal(parseDestination("apple", "apple"), null);
  assert.equal(parseDestination(undefined, "spotify"), null);
  assert.equal(parseDestination("tidal", "apple"), null);
});

test("a YouTube video as a song: Topic channels, 'Artist - Title', and the tags dropped", async () => {
  const { songFromVideo } = await load();
  assert.deepEqual(songFromVideo("Kill Bill", "SZA - Topic"), { title: "Kill Bill", artist: "SZA" });
  assert.deepEqual(songFromVideo("SZA - Kill Bill (Official Video)", "SZAVEVO"), { title: "Kill Bill", artist: "SZA" });
  assert.deepEqual(songFromVideo("Snooze [Lyric Video]", "SZAVEVO"), { title: "Snooze", artist: "SZA" });
  // A song whose real title has brackets keeps them.
  assert.deepEqual(songFromVideo("Love Galore (feat. Travis Scott)", "SZA - Topic"), { title: "Love Galore (feat. Travis Scott)", artist: "SZA" });
});

test("YouTube Music search button and ISO lengths", async () => {
  const { youtubeSearchUrl, isoDurationMs } = await load();
  assert.equal(youtubeSearchUrl("Kill Bill", "SZA"), "https://music.youtube.com/search?q=Kill%20Bill%20SZA");
  assert.equal(youtubeSearchUrl("A&B?", "C/D"), "https://music.youtube.com/search?q=A%26B%3F%20C%2FD");
  assert.equal(isoDurationMs("PT3M25S"), 205000);
  assert.equal(isoDurationMs("PT1H2M3S"), 3723000);
  assert.equal(isoDurationMs("PT45S"), 45000);
  assert.equal(isoDurationMs("P1D"), null);
  assert.equal(isoDurationMs(""), null);
});

test("YouTube search titles lose their HTML entities", async () => {
  const { unescapeHtml } = await import("../../supabase/functions/create-link/youtube.ts");
  assert.equal(unescapeHtml("Don&#39;t Stop &amp; Go &quot;Live&quot; &#x1F3B5;"), "Don't Stop & Go \"Live\" 🎵");
  assert.equal(unescapeHtml("&bogus; &#0;"), "&bogus; &#0;");
});

test("iTunes results: songs on music.apple.com only, artists split for R2, tracking dropped", async () => {
  const { toCandidate, splitArtists } = await load();
  assert.deepEqual(splitArtists("SZA & Kendrick Lamar"), [{ name: "SZA" }, { name: "Kendrick Lamar" }]);
  assert.deepEqual(splitArtists("A, B feat. C"), [{ name: "A" }, { name: "B" }, { name: "C" }]);
  const c = toCandidate({ kind: "song", trackId: 1657869393, trackName: "Kill Bill", artistName: "SZA", trackTimeMillis: 153947,
    trackExplicitness: "explicit", trackViewUrl: "https://music.apple.com/us/album/kill-bill/1657869377?i=1657869393&uo=4",
    artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg" });
  assert.deepEqual(c, { id: "1657869393", name: "Kill Bill", artists: [{ name: "SZA" }], duration_ms: 153947, explicit: true,
    url: "https://music.apple.com/us/album/kill-bill/1657869377?i=1657869393", artwork: "https://is1-ssl.mzstatic.com/image/thumb/a/300x300bb.jpg" });
  // Negative: not a song, not on music.apple.com, or art from elsewhere.
  assert.equal(toCandidate({ kind: "music-video", trackId: 1, trackName: "x", trackViewUrl: "https://music.apple.com/us/x" }), null);
  assert.equal(toCandidate({ kind: "song", trackId: 1, trackName: "x", trackViewUrl: "javascript:alert(1)" }), null);
  assert.equal(toCandidate({ kind: "song", trackId: 1, trackName: "x", trackViewUrl: "https://music.apple.com/us/x", artworkUrl100: "https://evil.example/a.jpg" }).artwork, null);
});
