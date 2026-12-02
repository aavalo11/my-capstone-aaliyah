// The sender's Crossfade links, saved in this browser only (ADR 0010).
// TODO(W10): real data. Workshop 4 swaps these five functions for a real database.
// Add ?demo=empty or ?demo=error to the URL to see each screen's empty or error state.
(function () {
  "use strict";

  // Each Google account keeps its own links on this device (ADR 0021). Signed out, the
  // plain key is used; nothing signed out can make links, so it stays empty for new visitors.
  var BASE_KEY = "crossfade-links-v1";
  function account() {
    try {
      var s = JSON.parse(localStorage.getItem("crossfade-session-v1") || "null");
      return s && s.user && s.user.id ? String(s.user.id) : "";
    } catch (e) { return ""; }
  }
  function scoped(base) { var id = account(); return id ? base + ":" + id : base; }
  var DEMO = new URLSearchParams(location.search).get("demo"); // "empty" | "error" | null
  var CODE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  var MAX_TITLE = 100;

  // Every failure is thrown as one of these, so screens can tell the user which one it was.
  function fail(name) { var e = new Error(name); e.name = name; return e; }

  function load() {
    if (DEMO === "error") throw fail("read-failed");
    if (DEMO === "empty") return [];
    var raw;
    try { raw = localStorage.getItem(scoped(BASE_KEY)); } catch (e) { throw fail("read-failed"); }
    if (!raw) return [];
    try {
      var rows = JSON.parse(raw);
      return Array.isArray(rows) ? rows : [];
    } catch (e) { throw fail("read-failed"); }
  }

  function save(rows) {
    if (DEMO === "error") throw fail("write-failed");
    try { localStorage.setItem(scoped(BASE_KEY), JSON.stringify(rows)); } catch (e) { throw fail("write-failed"); }
  }

  // Architecture §6: 10 random characters from [A-Za-z0-9].
  function newCode(taken) {
    for (;;) {
      var bytes = new Uint8Array(10), code = "";
      crypto.getRandomValues(bytes);
      for (var i = 0; i < bytes.length; i++) code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
      if (!taken[code]) return code;
    }
  }

  // The error name for a bad playlist name, or null. Screens use it to show every field error at once.
  function checkTitle(title) {
    var t = String(title == null ? "" : title).trim();
    if (!t) return "title-empty";
    if (t.length > MAX_TITLE) return "title-too-long";
    return null;
  }

  function cleanTitle(title) {
    var problem = checkTitle(title);
    if (problem) throw fail(problem);
    return String(title).trim();
  }

  // The playlist itself, without the share sheet's ?ls=1&app=music.
  function playlistKey(appleUrl) {
    try { var u = new URL(String(appleUrl).trim()); return u.hostname + u.pathname.replace(/\/$/, ""); }
    catch (e) { return String(appleUrl).trim(); }
  }

  function findIndex(rows, code) {
    for (var i = 0; i < rows.length; i++) if (rows[i].code === code) return i;
    return -1;
  }

  // Live links only, newest first. Tombstones are left out.
  function list() {
    return load().filter(function (r) { return !r.deleted_at; })
      .sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
  }

  // A live link, a tombstone ({ code, deleted_at }), or null if this code was never made here.
  function get(code) {
    var rows = load(), i = findIndex(rows, code);
    return i === -1 ? null : rows[i];
  }

  // Live links already made for the same Apple Music playlist.
  function samePlaylist(appleUrl) {
    var key = playlistKey(appleUrl);
    return list().filter(function (r) { return playlistKey(r.apple_url) === key; });
  }

  // report is create-link's match report ({ matched, total, tracks }), kept so the link can
  // show its songs, with the cover, owner, playlist, and each song's cover, length and near
  // version (ADR 0025, ADR 0026). TODO(W10): real data. Today it's the recorded build (ADR 0015).
  // code: the server's code when Crossfade's database already saved the link (ADR 0029), so
  // this copy and the friend's page agree. Without one, a new code is made here.
  function create(title, appleUrl, report, code) {
    var rows = load(), taken = {};
    rows.forEach(function (r) { taken[r.code] = true; });
    var now = new Date().toISOString();
    var given = typeof code === "string" && /^[A-Za-z0-9]{10}$/.test(code) && !taken[code] ? code : null;
    var link = { code: given || newCode(taken), title: cleanTitle(title), apple_url: String(appleUrl).trim(),
      created_at: now, updated_at: now };
    if (given) link.server = true;
    if (report && Array.isArray(report.tracks)) {
      var brief = function (s) { return s ? { id: s.id, title: s.title, artists: s.artists } : null; };
      link.report = { sample: !!report.sample, name: typeof report.name === "string" ? report.name : null, matched: report.matched, total: report.total,
        owner: report.owner || null, artwork: report.artwork || null, spotify_playlist_id: report.spotify_playlist_id || null,
        from: report.from || "apple", to: report.to || "spotify", // ADR 0038
        tracks: report.tracks.map(function (t) {
          return { position: t.position, title: t.title, artist: t.artist, tier: t.tier,
            spotify: brief(t.spotify), artwork: t.artwork || null,
            duration_ms: typeof t.duration_ms === "number" ? t.duration_ms : null, near: brief(t.near),
            dest: t.dest && typeof t.dest.url === "string" ? { id: t.dest.id || null, title: t.dest.title, artists: t.dest.artists, url: t.dest.url } : null };
        }) };
    }
    rows.push(link);
    save(rows);
    return link;
  }

  // The code never changes, so a link that's already been texted keeps working.
  function rename(code, title) {
    var rows = load(), i = findIndex(rows, code);
    if (i === -1 || rows[i].deleted_at) throw fail("not-found");
    var t = cleanTitle(title);
    if (t === rows[i].title) return rows[i]; // nothing changed, so it isn't "renamed"
    rows[i].title = t;
    rows[i].updated_at = new Date().toISOString();
    save(rows);
    return rows[i];
  }

  // Keeps only the code and when it went, so the friend's page can say "removed".
  function remove(code) {
    var rows = load(), i = findIndex(rows, code);
    if (i === -1 || rows[i].deleted_at) throw fail("not-found");
    rows[i] = { code: code, deleted_at: new Date().toISOString() };
    save(rows);
  }

  window.CrossfadeLinks = {
    list: list, get: get, create: create, rename: rename, remove: remove,
    checkTitle: checkTitle, samePlaylist: samePlaylist, MAX_TITLE: MAX_TITLE,
  };
  // The key for whoever is signed in right now, for screens listening to "storage" events.
  Object.defineProperty(window.CrossfadeLinks, "KEY", { get: function () { return scoped(BASE_KEY); } });

  // Friends' links this browser has opened at p.html (ADR 0018, S17). One row per code,
  // { code, title, track_count, matched, sample, artwork, owner, sender, opened_at }, newest first.
  // artwork and owner draw the row's cover and Playlist · owner line (ADR 0028); apple_name
  // tells a renamed link, which gets a drawn cover (ADR 0030).
  // TODO(W10): real data. Moves to the database with sender sign-in.
  var RECEIVED_KEY = "crossfade-received-v1"; // per account too (ADR 0021)

  function loadReceived() {
    if (DEMO === "error") throw fail("read-failed");
    if (DEMO === "empty") return [];
    var raw;
    try { raw = localStorage.getItem(scoped(RECEIVED_KEY)); } catch (e) { throw fail("read-failed"); }
    if (!raw) return [];
    try {
      var rows = JSON.parse(raw);
      return Array.isArray(rows) ? rows : [];
    } catch (e) { throw fail("read-failed"); }
  }

  function listReceived() {
    return loadReceived().slice().sort(function (a, b) { return a.opened_at < b.opened_at ? 1 : -1; });
  }

  // Opening the same link again moves it to the top and keeps its newest name.
  function addReceived(row) {
    var rows = loadReceived().filter(function (r) { return r.code !== row.code; });
    rows.push({ code: String(row.code), title: String(row.title || ""), track_count: row.track_count | 0,
      matched: row.matched | 0, sample: !!row.sample,
      artwork: typeof row.artwork === "string" ? row.artwork : null, owner: typeof row.owner === "string" ? row.owner : null,
      apple_name: typeof row.apple_name === "string" ? row.apple_name : null, // ADR 0030: drawn cover when renamed
      sender: typeof row.sender === "string" ? row.sender : null, // ADR 0034: "Sent to you by @name"
      destination: row.destination === "apple" || row.destination === "youtube" ? row.destination : "spotify", // ADR 0038
      opened_at: new Date().toISOString() });
    try { localStorage.setItem(scoped(RECEIVED_KEY), JSON.stringify(rows)); } catch (e) { throw fail("write-failed"); }
  }

  window.CrossfadeReceived = { list: listReceived, add: addReceived };
  Object.defineProperty(window.CrossfadeReceived, "KEY", { get: function () { return scoped(RECEIVED_KEY); } });
})();
