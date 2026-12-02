// Recipient link page (PRD R3 + R5). Locally it opens as p.html?code=<code>; on Netlify
// /p/<code> rewrites here (ADR 0008). Add ?demo=empty or ?demo=error to see those states.
(function () {
  "use strict";

  var view = document.getElementById("view");
  var params = new URLSearchParams(location.search);
  var DEMO = params.get("demo"); // "empty" | "error" | null
  // Codes are only [A-Za-z0-9], so anything else is junk a messaging app added (a trailing "." or ")").
  var CODE = (params.get("code") || location.pathname.split("/p/")[1] || "").replace(/[^A-Za-z0-9]/g, "");

  var esc = window.CrossfadeUI.esc, stateBlock = window.CrossfadeUI.stateBlock; // ui.js (ADR 0023)

  // Where a link comes from, in order: a link made in this browser before Phase 10 (ADR 0010),
  // then Crossfade's database through get_link (architecture §3, ADR 0029), then the made-up
  // sample link (code=sample), which stays labelled as made up.
  function fetchLink(code) {
    if (DEMO === "error") return Promise.reject(new Error("demo"));
    // A link made in this browser (ADR 0010), with the songs from its recorded build (ADR 0015).
    var mine;
    try { mine = window.CrossfadeLinks.get(code); } catch (e) { mine = null; }
    // A link saved online always comes from the database, so a rename or delete made anywhere
    // shows here (ADR 0031). This browser's copy is only for links from before that.
    var own = !!mine; // made in this browser: yours, so it isn't listed as sent to you
    if (mine && mine.server) mine = null;
    if (mine) {
      if (mine.deleted_at) return Promise.resolve({ removed: true });
      var r = mine.report || { tracks: [] };
      return Promise.resolve({ local: true, sample: !!r.sample, name: mine.title, appleName: r.name || null, owner: r.owner || null, artwork: r.artwork || null,
        from: r.from || "apple", to: r.to || "spotify",
        spotify_playlist_id: r.spotify_playlist_id || null, tracks: r.tracks });
    }
    if (code !== "sample") {
      return window.CrossfadeServer.getLink(code).then(function (d) {
        if (!d) return null;
        if (d.removed) return { removed: true };
        if (DEMO === "empty") d.tracks = [];
        return { own: own, name: d.name, appleName: d.apple_name || null, owner: d.owner || null, artwork: d.artwork_url || null, sender: d.sender || null,
          from: d.source || "apple", to: d.destination || "spotify", // ADR 0038
          spotify_playlist_id: d.spotify_playlist_id, tracks: window.CrossfadeReport.fromRows(d.tracks, d.sender) };
      });
    }
    return fetch("sample/link-sample.json")
      .then(function (res) {
        if (!res.ok) throw new Error("http-" + res.status);
        return res.json();
      })
      .then(function (d) {
        var link = d.links[code] || null;
        if (link && DEMO === "empty") link = { name: link.name, spotify_playlist_id: null, tracks: [] };
        if (!link) return null;
        // get_link's rows (architecture §4) in report-view.js's shape.
        return { sample: true, name: link.name, owner: link.owner || null, artwork: link.artwork_url || null,
          spotify_playlist_id: link.spotify_playlist_id,
          tracks: link.tracks.slice().sort(function (a, b) { return a.position - b.position; }).map(function (t) {
            return { title: t.source_title, artist: t.source_artist, tier: t.tier,
              artwork: t.artwork_url || null, duration_ms: t.duration_ms || null,
              near: t.near_track_id ? { id: t.near_track_id, title: t.near_title, artists: t.near_artists } : null,
              spotify: t.tier === "unmatched" ? null : { id: t.spotify_track_id || null, title: t.spotify_title, artists: t.spotify_artists } };
          }) };
      });
  }

  function render() {
    view.innerHTML = stateBlock("Loading…", "");

    fetchLink(CODE).then(function (link) {
      if (!link) {
        view.innerHTML = '<div class="card">' + stateBlock("This Crossfade link doesn't exist.",
          "Check that the whole link was copied, or ask whoever sent it.") + "</div>";
        return;
      }
      if (link.removed) {
        view.innerHTML = '<div class="card">' + stateBlock("This link was removed by whoever sent it.",
          "Nothing in your music app was touched. Ask them for a new link if they meant to send it.") + "</div>";
        return;
      }
      var R = window.CrossfadeReport;
      // Remember a friend's link for Playlists, marked "Sent to you" (ADR 0018, 0034). Your own
      // links aren't. If this browser won't save, the page still shows the playlist.
      // Opened from a friend's profile (ADR 0037): they didn't send it, so it isn't "Sent to you".
      if (!link.local && !link.own && !DEMO && params.get("from") !== "profile") {
        try { window.CrossfadeReceived.add({ code: CODE, title: link.name, track_count: link.tracks.length, matched: R.matched(link.tracks, link.to), sample: !!link.sample,
          destination: link.to || "spotify",
          artwork: link.artwork || null, owner: link.owner || null, apple_name: link.appleName || null, sender: link.sender || null }); }
        catch (e) { /* nothing to show: the playlist is what the friend came for */ }
      }
      var to = link.to || "spotify";
      var btn = R.playButton(to, link.spotify_playlist_id, link.tracks, link.name), play = btn && btn.url;
      // A link made on this device holds a real Spotify run (ADR 0025), so it isn't labelled.
      // The made-up link (code=sample) still is: its songs and matches are invented.
      var notice = !link.local && link.sample
        ? '<div class="notice"><b>Sample playlist.</b> These songs and matches are made up.</div>' : "";
      if (!link.tracks.length) {
        view.innerHTML = notice + R.header({ name: link.name, appleName: link.appleName, owner: link.owner, from: link.from, artwork: link.artwork }) +
          '<div class="card">' + stateBlock("This playlist has no songs", "There's nothing here to play.") + "</div>";
        return;
      }
      // R3: X counts exact and close, counted from the rows so the headline can't disagree with them.
      view.innerHTML = notice +
        R.header({ name: link.name, appleName: link.appleName, owner: link.owner, from: link.from, artwork: link.artwork, playUrl: play,
          playLabel: btn && btn.label, playId: btn && btn.id,
          extra: '<p class="muted" id="match-headline">' + esc(R.headline(link.tracks, to)) + "</p>",
          // ADR 0038: Apple Music and YouTube Music links are a button per song, not a playlist.
          after: play && to === "youtube" ? '<p class="small muted pl-sub" id="dest-hint">Play all opens the matched songs as one YouTube playlist. ' +
              "Nothing is ever added to your library.</p>"
            : play ? '<p class="small muted pl-sub">Nothing is ever added to your library.</p>'
            : to !== "spotify" ? '<p class="small muted pl-sub" id="dest-hint">Tap a song to ' + (to === "youtube" ? "find it on YouTube Music" : "open it in Apple Music") +
              ". Nothing is ever added to your library.</p>" : "" }) +
        '<div class="card">' + R.list(link.tracks, to) + "</div>";
    }).catch(function () {
      view.innerHTML = '<div class="card">' + stateBlock("Couldn't open this playlist",
        "Crossfade couldn't load it. Nothing in your music app was touched.",
        '<button class="btn quiet" type="button" id="retry">Try again</button>') + "</div>";
      document.getElementById("retry").onclick = render;
    });
  }

  // The sender renamed or deleted this link in another tab, or Back restored an old copy of the page.
  window.addEventListener("storage", function (e) { if (e.key === window.CrossfadeLinks.KEY) render(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) render(); });

  render();
})();
