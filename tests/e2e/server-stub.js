// A FAKE Crossfade server for browser checks (ADR 0029). Playwright answers the three Edge
// Functions and the database functions here, so no check reaches the real Supabase or Spotify.
// Matching returns the recorded build (src/sample/build-sample.json) unless a check sets its own.
// Links published here are kept for this check file's process, so a second browser (a friend's
// phone) can open them through get_link.
const fs = require("node:fs");
const path = require("node:path");

const SAMPLE = JSON.parse(fs.readFileSync(path.join(__dirname, "../../src/sample/build-sample.json"), "utf8")).report;
let report = SAMPLE;
const drafts = new Map(); // build_id → report
const links = new Map(); // code → get_link's answer
const calls = []; // { fn, body } for checks that look at what was sent
const started = new Map(); // build_id → when matching began, for get_build's progress
const MATCH_MS = 1500; // long enough for the page to show a "Matching X of N…" line

// Two songs search-songs can return. Real-shaped ids, made-up songs.
const SONGS = [
  { id: "4iV5W9uYEdYUVa79Axb7Rh", title: "Test Song One", artists: "Test Artist", artwork: null, duration_ms: 201000, explicit: false },
  { id: "1301WleyT98MSxVHPZCA6M", title: "Test Song Two", artists: "Test Artist", artwork: null, duration_ms: 185000, explicit: true },
];

function setReport(r) { report = r || SAMPLE; }

function code10() {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length: 10 }, () => A[Math.floor(Math.random() * 62)]).join("");
}

const json = (route, status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const bodyOf = (route) => { try { return JSON.parse(route.request().postData() || "{}"); } catch (e) { return {}; } };
const authed = (route) => /^Bearer \S+/.test(route.request().headers()["authorization"] || "");
// Who's asking: the session token stands in for the account, as auth.uid() does on the server.
const who = (route) => (route.request().headers()["authorization"] || "").replace(/^Bearer /, "");

async function stubServer(ctx) {
  await ctx.route("**/functions/v1/match-playlist", (route) => {
    const b = bodyOf(route); calls.push({ fn: "match", body: b });
    if (!authed(route)) return json(route, 401, { error: "Sign in to make a link." });
    const r = JSON.parse(JSON.stringify(report));
    drafts.set(b.build_id, r);
    started.set(b.build_id, { at: Date.now(), total: r.tracks.length });
    return new Promise((done) => setTimeout(done, MATCH_MS)).then(() =>
      json(route, 200, { build_id: b.build_id, report: r, publishable: r.tracks.some((t) => t.tier !== "unmatched") }));
  });
  await ctx.route("**/functions/v1/search-songs", (route) => {
    const b = bodyOf(route); calls.push({ fn: "search", body: b });
    if (!String(b.q || "").trim()) return json(route, 400, { error: "Type a song or an artist to search." });
    return json(route, 200, { songs: SONGS });
  });
  await ctx.route("**/functions/v1/publish-link", (route) => {
    const b = bodyOf(route); calls.push({ fn: "publish", body: b });
    const d = drafts.get(b.build_id);
    if (!d) return json(route, 404, { error: "That match isn't here anymore. Paste the link again." });
    drafts.delete(b.build_id);
    const removed = new Set(b.remove || []);
    const kept = d.tracks.filter((t) => !removed.has(t.position));
    const last = d.tracks.reduce((m, t) => Math.max(m, t.position), 0);
    const added = (b.add || []).map((id, i) => {
      const s = SONGS.find((x) => x.id === id);
      return { position: last + 1 + i, title: s.title, artist: s.artists, tier: "added", spotify: { id: s.id, title: s.title, artists: s.artists },
        artwork: s.artwork, duration_ms: s.duration_ms, near: null };
    });
    const tracks = kept.concat(added);
    const out = { ...d, matched: kept.filter((t) => t.tier !== "unmatched").length, total: kept.length, tracks };
    const code = code10();
    const playlist = SAMPLE.spotify_playlist_id || "65q3ybp851nrVfF2WzOZez";
    links.set(code, {
      owner_token: who(route), title: String(b.title || "").trim() || d.name, created_at: new Date().toISOString(), deleted: false,
      apple_url: "https://music.apple.com/us/playlist/x/pl.u-stub", matched_count: tracks.filter((t) => t.spotify).length,
      code, name: String(b.title || "").trim() || d.name, apple_name: d.name, owner: d.owner, artwork_url: d.artwork, spotify_playlist_id: playlist, sender: "test_sender",
      tracks: tracks.map((t, i) => ({ position: i, source_title: t.title, source_artist: t.artist, tier: t.tier,
        spotify_track_id: t.spotify ? t.spotify.id : null, spotify_title: t.spotify ? t.spotify.title : null, spotify_artists: t.spotify ? t.spotify.artists : null,
        artwork_url: t.artwork, duration_ms: t.duration_ms, near_track_id: t.near ? t.near.id : null,
        near_title: t.near ? t.near.title : null, near_artists: t.near ? t.near.artists : null })),
    });
    return json(route, 200, { code, report: out, spotify_playlist_id: playlist });
  });
  // edit-link (ADR 0032): only the caller's own link; kept rows in order, then added songs.
  await ctx.route("**/functions/v1/edit-link", (route) => {
    const b = bodyOf(route); calls.push({ fn: "edit", body: b });
    if (!authed(route)) return json(route, 401, { error: "Sign in to make a link." });
    const l = links.get(b.code);
    if (!l || l.deleted || l.owner_token !== who(route)) return json(route, 404, { error: "That link isn't one of yours, or it was deleted." });
    const removed = new Set(b.remove || []);
    if (![...removed].every((p) => l.tracks.some((t) => t.position === p))) return json(route, 400, { error: "Those changes didn't add up. Reload the page and try again." });
    const added = (b.add || []).map((id) => SONGS.find((x) => x.id === id)).map((s) => ({ source_title: s.title, source_artist: s.artists, tier: "added",
      spotify_track_id: s.id, spotify_title: s.title, spotify_artists: s.artists, artwork_url: s.artwork, duration_ms: s.duration_ms,
      near_track_id: null, near_title: null, near_artists: null }));
    const rows = l.tracks.filter((t) => !removed.has(t.position)).concat(added).map((t, i) => ({ ...t, position: i }));
    if (!rows.some((t) => t.spotify_track_id)) return json(route, 422, { error: "There are no songs left to put in the playlist." });
    l.tracks = rows; l.matched_count = rows.filter((t) => t.spotify_track_id).length; l.updated_at = new Date().toISOString();
    return json(route, 200, { code: b.code, tracks: rows });
  });
  await ctx.route("**/rest/v1/rpc/get_build", (route) => {
    const s = started.get(bodyOf(route).p_id);
    if (!s) return json(route, 200, null);
    const done = Math.min(s.total, Math.floor((Date.now() - s.at) / MATCH_MS * s.total));
    return json(route, 200, { done, total: s.total, status: "running" });
  });
  // get_link: anyone. A deleted link answers { removed: true }, as the real function does.
  await ctx.route("**/rest/v1/rpc/get_link", (route) => {
    const l = links.get(bodyOf(route).p_code);
    if (!l) return json(route, 200, null);
    if (l.deleted) return json(route, 200, { removed: true });
    const { owner_token, deleted, created_at, title, apple_url, matched_count, ...pub } = l;
    return json(route, 200, { ...pub, name: title });
  });
  // my_links / rename_link / delete_link: only the caller's own links (ADR 0031).
  const mine = (route) => [...links.values()].filter((l) => l.owner_token === who(route) && !l.deleted);
  await ctx.route("**/rest/v1/rpc/my_links", (route) => {
    if (!authed(route)) return json(route, 401, { message: "permission denied for function my_links" });
    return json(route, 200, mine(route).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((l) => ({
      code: l.code, title: l.title, apple_url: l.apple_url, apple_name: l.apple_name, owner: l.owner, artwork_url: l.artwork_url,
      spotify_playlist_id: l.spotify_playlist_id, track_count: l.tracks.length, matched_count: l.matched_count,
      created_at: l.created_at, updated_at: l.updated_at || l.created_at })));
  });
  await ctx.route("**/rest/v1/rpc/rename_link", (route) => {
    const b = bodyOf(route); calls.push({ fn: "rename", body: b });
    const l = mine(route).find((x) => x.code === b.p_code);
    if (!l) return json(route, 200, false);
    l.title = String(b.p_title).trim(); l.updated_at = new Date().toISOString();
    return json(route, 200, true);
  });
  await ctx.route("**/rest/v1/rpc/delete_link", (route) => {
    const b = bodyOf(route); calls.push({ fn: "delete", body: b });
    const l = mine(route).find((x) => x.code === b.p_code);
    if (!l) return json(route, 200, false);
    l.deleted = true;
    return json(route, 200, true);
  });
  return ctx;
}

// After tapping Create link: wait for the match, then tap Create playlist (unless a field
// error or a build error stopped it), then wait for the link or an error.
async function finishBuild(page) {
  await page.waitForFunction(() => !document.querySelector("#build-progress"));
  if (!(await page.$("#publish"))) return;
  await page.click("#publish");
  await page.waitForFunction(() => document.querySelector("#made-url") || (document.querySelector("#draft-error") || {}).textContent ||
    document.querySelector("#create-result .notice.error"));
}

// After Save or Delete on a Made by me row: wait until the change is done (the row is back to
// normal) or the page says why it isn't (a field error or a notice). The change is a server
// call now (ADR 0031), so the page isn't updated the instant the button is clicked.
async function settled(page) {
  await page.waitForFunction(() => {
    const box = document.getElementById("my-links");
    if (!box) return true;
    const open = box.querySelector("[data-rename-form], [data-confirm-delete]");
    const said = [...box.querySelectorAll(".field-error, .notice")].some((e) => e.textContent.trim());
    return !open || said;
  });
}

module.exports = { stubServer, finishBuild, settled, setReport, calls, links, SONGS };
