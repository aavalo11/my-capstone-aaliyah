// Unit tests for supabase/functions/create-link/spotify.ts: what searchTrack sends (PRD R2).
// No network and no secrets: fetch is replaced for each test.
const { test } = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../../supabase/functions/create-link/spotify.ts");

async function capture(fn) {
  const real = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ url: new URL(url), init }); return new Response('{"tracks":{"total":0,"items":[]}}', { status: 200 }); };
  try { await fn(); } finally { globalThis.fetch = real; }
  return seen;
}

test("searchTrack sends R2's quoted query, market=US and the first 10 results", async () => {
  const { searchTrack } = await load();
  const [req] = await capture(() => searchTrack("tok", "Suit & Tie (feat. JAŸ-Z)", "Justin Timberlake"));
  assert.equal(req.url.origin + req.url.pathname, "https://api.spotify.com/v1/search");
  assert.equal(req.url.searchParams.get("q"), 'track:"Suit & Tie" artist:"Justin Timberlake"' /* ADR 0041: no feature in the query */);
  assert.equal(req.url.searchParams.get("type"), "track");
  assert.equal(req.url.searchParams.get("market"), "US");
  assert.equal(req.url.searchParams.get("limit"), "10");
  assert.equal(req.init.headers.Authorization, "Bearer tok");
});

test("ADR 0041: the query drops feature segments, the way R2's normalization does, and nothing else", async () => {
  const { trackQuery, withoutFeatures } = await load();
  // The four the benchmark found: each returned 0 results with the feature in the query.
  assert.equal(trackQuery("Pink Matter (feat. André 3000)", "Frank Ocean"), 'track:"Pink Matter" artist:"Frank Ocean"');
  assert.equal(withoutFeatures("She (feat. Frank Ocean)"), "She");
  assert.equal(withoutFeatures("2SEATER (feat. Aaron Shaw, Samantha Nelson, and Austin Feinstein)"), "2SEATER");
  assert.equal(withoutFeatures("Kiss Me Thru the Phone [ft. Sammie]"), "Kiss Me Thru the Phone");
  assert.equal(withoutFeatures("Love Me (with Lil Wayne)"), "Love Me");
  assert.equal(withoutFeatures("Don't You Worry Child - feat. John Martin"), "Don't You Worry Child");
  // Negative: what isn't a feature stays, so R2 still decides on the real title.
  assert.equal(withoutFeatures("Without You (Without You Remix)"), "Without You (Without You Remix)");
  // A title that is nothing but a feature-looking bracket is sent as Apple wrote it, never empty.
  assert.equal(withoutFeatures("(With You)"), "(With You)");
  assert.equal(withoutFeatures("Bennie and the Jets (2014 Remaster)"), "Bennie and the Jets (2014 Remaster)");
  assert.equal(withoutFeatures("Purple Rain (Live)"), "Purple Rain (Live)");
  assert.equal(withoutFeatures("Featherweight (feather mix)"), "Featherweight (feather mix)");
  assert.equal(withoutFeatures("I Don't F**k With You (feat. E-40)"), "I Don't F**k With You");
});

test("trackQuery replaces double quotes inside a name with a space (architecture §5)", async () => {
  const { trackQuery } = await load();
  assert.equal(trackQuery('The "Real" One', "SZA"), 'track:"The  Real  One" artist:"SZA"');
});

test("Negative: a non-200 from Spotify throws SpotifyError with the status and body", async () => {
  const { searchTrack, SpotifyError } = await load();
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"error":{"status":401,"message":"Invalid access token"}}', { status: 401 });
  try {
    await assert.rejects(searchTrack("bad", "a", "b"), (e) => e instanceof SpotifyError && e.status === 401 && e.body.error.message === "Invalid access token");
  } finally { globalThis.fetch = real; }
});
