// Crossfade front end. No framework and no build step: hash routes render into #view.
// Add ?demo=empty or ?demo=error to the URL to see each screen's empty or error state.
// Create plays back a recorded create-link run until the real one is deployed (ADR 0015).
(function () {
  "use strict";

  var view = document.getElementById("view");
  var DEMO = new URLSearchParams(location.search).get("demo"); // "empty" | "error" | null

  // ---------- helpers ----------

  var esc = window.CrossfadeUI.esc, stateBlock = window.CrossfadeUI.stateBlock; // ui.js (ADR 0023)

  function storage(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (e) { return null; }
  }

  function formatDate(iso) {
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }


  // ---------- screens ----------

  // ---------- Apple's free public charts (no key, readable from the browser) ----------

  function fetchJSON(url, ms) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, ms || 8000);
    return fetch(url, { signal: controller.signal })
      .then(function (res) {
        if (!res.ok) throw new Error("http-" + res.status);
        return res.json();
      })
      .finally(function () { clearTimeout(timer); });
  }

  // The iTunes RSS feed is old and undocumented. If Apple retires it, these sections show
  // their error state and the rest of Home keeps working.
  function fetchChart(kind, limit) {
    if (DEMO === "empty") return Promise.resolve([]);
    if (DEMO === "error") return Promise.reject(new Error("demo"));
    return fetchJSON("https://itunes.apple.com/us/rss/" + kind + "/limit=" + limit + "/json")
      .then(function (d) {
        var entries = (d.feed && d.feed.entry) || [];
        if (!Array.isArray(entries)) entries = [entries];
        return entries.map(function (e) {
          var images = e["im:image"] || [];
          return {
            title: e["im:name"] ? e["im:name"].label : "",
            artist: e["im:artist"] ? e["im:artist"].label : "",
            art: images.length ? images[images.length - 1].label : "",
            url: e.id ? e.id.label : "",
            released: e["im:releaseDate"] ? e["im:releaseDate"].label : "",
          };
        });
      });
  }

  // Search only: Spotify opens its own search page, no API or key involved.
  function spotifySearchUrl(song) {
    return "https://open.spotify.com/search/" + encodeURIComponent(song.title + " " + song.artist);
  }

  function art(src, label) {
    return src
      ? '<img class="art" src="' + esc(src) + '" alt="" loading="lazy">'
      : '<span class="art art-blank" aria-hidden="true">' + esc((label || "?")[0]) + "</span>";
  }

  // ---------- screens ----------

  function renderHome() {
    view.innerHTML =
      '<div class="home">' +
        '<section class="hero span-all">' +
          "<h1>Send a playlist</h1>" +
          '<p class="muted">Paste a playlist from Apple Music or YouTube, or songs from Spotify. Your friend gets one link for the app they use.</p>' +
          '<form class="hero-form" id="hero-form" novalidate>' +
            '<input id="hero-link" type="url" inputmode="url" autocomplete="off" aria-label="Playlist link" placeholder="Apple Music or YouTube playlist link">' +
            '<button class="btn" type="submit">Continue</button>' +
          "</form>" +
          '<div class="field-error" id="hero-error" role="alert"></div>' +
        "</section>" +

        '<section class="span-all">' +
          '<div class="tiles">' +
            tile("#/create", "＋", "New playlist link", "Paste and send") +
            tile("", "⎘", "Paste from clipboard", "Skip the typing", "paste") +
            tile("", "✉", "Invite a friend", "Copy the app link", "invite") +
            tile("#/friends", "☺", "Friends", "Who you share with") +
          "</div>" +
          '<div class="small muted" id="tile-msg" role="status" style="min-height:1.2em;margin-top:6px"></div>' +
        "</section>" +

        '<div class="col">' +
          '<section><div class="section-head"><h2>Recently added</h2><a class="small" href="#/create">Add one</a></div>' +
            '<div id="recent">' + stateBlock("Loading…", "") + "</div></section>" +

          '<section><div class="section-head"><h2>New this week</h2><span class="small muted">Released in the last 14 days</span></div>' +
            '<div id="new-songs">' + stateBlock("Loading…", "") + "</div></section>" +

          '<section><div class="section-head"><h2>Top albums</h2><span class="small muted">Apple Music, US</span></div>' +
            '<div id="top-albums">' + stateBlock("Loading…", "") + "</div></section>" +
        "</div>" +

        '<div class="col">' +
          '<section><h2>Your numbers</h2><div id="stats" class="stats">' + stateBlock("Loading…", "") + "</div></section>" +

          '<section><div class="section-head"><h2>Top songs</h2><span class="small muted">Apple Music, US</span></div>' +
            '<div class="card" id="top-songs">' + stateBlock("Loading…", "") + "</div></section>" +
        "</div>" +
      "</div>";

    document.getElementById("hero-form").onsubmit = function (e) {
      e.preventDefault();
      var link = document.getElementById("hero-link").value;
      var problem = checkSource(link).error;
      if (problem) { document.getElementById("hero-error").textContent = problem; return; }
      storage("crossfade-prefill", link.trim());
      location.hash = "#/create";
    };
    wireTiles();
    loadRecent();
    loadCharts();
  }

  function tile(href, icon, label, sub, action, disabled) {
    var inner = '<span class="tile-ico" aria-hidden="true">' + icon + "</span>" +
      '<span class="tile-label">' + esc(label) + '</span><span class="tile-sub">' + esc(sub) + "</span>";
    if (href) return '<a class="tile" href="' + href + '">' + inner + "</a>";
    return '<button class="tile" type="button"' + (action ? ' data-action="' + action + '"' : "") +
      (disabled ? " disabled" : "") + ">" + inner + "</button>";
  }

  function wireTiles() {
    var msg = document.getElementById("tile-msg");
    view.querySelectorAll("[data-action]").forEach(function (b) {
      b.onclick = function () {
        var action = b.getAttribute("data-action");
        msg.textContent = "";
        if (action === "paste") {
          if (!navigator.clipboard || !navigator.clipboard.readText) {
            msg.textContent = "This browser won't share the clipboard. Paste into the box above instead.";
            return;
          }
          navigator.clipboard.readText().then(function (text) {
            document.getElementById("hero-link").value = text;
            document.getElementById("hero-form").requestSubmit();
          }).catch(function () {
            msg.textContent = "The clipboard was blocked. Paste into the box above instead.";
          });
        }
        if (action === "invite") {
          var link = location.origin + location.pathname;
          var done = function () { msg.textContent = "Copied " + link; };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(link).then(done, function () { msg.textContent = "Copy this link: " + link; });
          } else {
            msg.textContent = "Copy this link: " + link;
          }
        }
      };
    });
  }

  // ---------- your links (create, read, rename, delete; ADR 0010) ----------

  var LINK_ERRORS = {
    "title-empty": "Give the playlist a name.",
    "title-too-long": "Keep the name to " + window.CrossfadeLinks.MAX_TITLE + " characters or fewer.",
    "not-found": "That link was already deleted, maybe in another tab. Nothing else changed.",
    "read-failed": "Couldn't read the links saved on this device, so nothing was saved.",
    "write-failed": "Couldn't save on this device. Nothing changed.",
  };

  function linkError(err) {
    return LINK_ERRORS[err && err.name] || "Something went wrong. Nothing changed.";
  }

  function recipientUrl(code) {
    return location.origin + location.pathname.replace(/[^/]*$/, "") + "p.html?code=" + encodeURIComponent(code);
  }

  // ---------- your links: Crossfade's database first (ADR 0029, 0031) ----------
  // my_links gives the signed-in sender's own links on any device. This browser's copy adds the
  // songs for a link made here, and holds links made before links were saved online, which
  // stay listed as "On this device only". Resolves newest first; rejects if the server can't
  // be reached (err.name "network" / "signed-out").
  function fetchMyLinks() {
    var local = [];
    try { local = window.CrossfadeLinks.list(); } catch (e) { local = []; /* the server copy is enough */ }
    var byCode = {};
    local.forEach(function (l) { byCode[l.code] = l; });
    return window.CrossfadeServer.myLinks(window.CrossfadeAuth.token()).then(function (server) {
      var online = {};
      var rows = (Array.isArray(server) ? server : []).map(function (sv) {
        online[sv.code] = true;
        var mine = byCode[sv.code];
        var report = Object.assign({ tracks: [] }, mine && mine.report, {
          name: sv.apple_name || (mine && mine.report && mine.report.name) || null,
          owner: sv.owner || null, artwork: sv.artwork_url || null, spotify_playlist_id: sv.spotify_playlist_id || null,
          from: sv.source || "apple", to: sv.destination || "spotify", // ADR 0038
        });
        return { code: sv.code, title: sv.title, apple_url: sv.apple_url, created_at: sv.created_at, updated_at: sv.updated_at, destination: report.to,
          server: true, track_count: sv.track_count, matched_count: sv.matched_count, report: report };
      });
      // A copy marked server but missing online was deleted there (or on another device): not listed.
      var legacy = local.filter(function (l) { return !l.server && !online[l.code]; }).map(function (l) {
        return Object.assign({}, l, { legacy: true });
      });
      return rows.concat(legacy).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
    });
  }

  // ADR 0034: friends' links opened in this browser join the one list, minus any that are
  // yours. If this browser won't read them they're left out: the list still has your own.
  function receivedRows(mine) {
    var rows = [];
    try { rows = window.CrossfadeReceived.list(); } catch (e) { rows = []; }
    return rows.filter(function (r) { return !mine[r.code]; }).map(function (r) {
      return { code: r.code, title: r.title, created_at: r.opened_at, received: true, sample: !!r.sample, sender: r.sender || null, destination: r.destination,
        report: { owner: r.owner || null, artwork: r.artwork || null, name: r.apple_name || null } };
    });
  }
  // shared: links friends sent you in the app (ADR 0036), on any device. They win over this
  // browser's copy of the same link, since they know who sent it.
  function withReceived(rows, shared) {
    var seen = {};
    rows.forEach(function (r) { seen[r.code] = true; });
    var sent = (Array.isArray(shared) ? shared : []).filter(function (x) { return !seen[x.code]; }).map(function (x) {
      seen[x.code] = true;
      return { code: x.code, title: x.title, created_at: x.shared_at, received: true, sender: x.sender || null, destination: x.destination,
        report: { owner: x.owner || null, artwork: x.artwork_url || null, name: x.apple_name || null } };
    });
    return rows.concat(sent, receivedRows(seen)).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
  }

  // What to tell the sender when a database change fails.
  function myLinkError(err) {
    if (err && err.name === "signed-out") return "Your sign-in ran out. Sign in again, then try once more.";
    if (err && (err.name === "network" || err.name === "http" || err.name === "not-configured")) return "Couldn't reach Crossfade. Nothing changed. Try again.";
    return linkError(err);
  }

  // The one row being renamed or deleted: { code, kind: "rename" | "delete", value, error }, or null.
  var linkMode = null;
  var myLinksCache = null; // the last list fetched, so opening Rename doesn't refetch

  // notice: a message above the list, for a change that no longer has a row to show it in.
  function loadMyLinks(mode, notice) {
    var box = document.getElementById("my-links");
    if (!box) return;
    linkMode = mode || null;
    // Opening Rename or Delete redraws from the list already on screen; anything else refetches.
    if (linkMode && myLinksCache) { drawMyLinks(box, myLinksCache, notice); return; }
    // Signed out there's no account to have made anything (ADR 0021): only friends' links.
    if (!window.CrossfadeAuth.user()) { myLinksCache = null; drawMyLinks(box, receivedRows({}), notice); return; }
    if (!myLinksCache) box.innerHTML = '<div class="card">' + stateBlock("Loading…", "") + "</div>";
    // Links friends sent in the app are extra: if they can't load, your own links still show.
    var shared = window.CrossfadeServer.sharedWithMe(window.CrossfadeAuth.token()).catch(function () { return []; });
    Promise.all([fetchMyLinks(), shared]).then(function (got) {
      var rows = withReceived(got[0], got[1]);
      myLinksCache = rows;
      if (document.getElementById("my-links") === box) drawMyLinks(box, rows, notice);
    }, function (err) {
      myLinksCache = null;
      box.innerHTML = '<div class="card">' + stateBlock("Couldn't read your links",
        err && err.name === "signed-out" ? "Your sign-in ran out. Sign in again to see them. Nothing was deleted."
          : "Crossfade couldn't load your links. Nothing was deleted.",
        '<button class="btn quiet" type="button" id="links-retry">Try again</button>') + "</div>";
      document.getElementById("links-retry").onclick = function () { loadMyLinks(); };
    });
  }

  function drawMyLinks(box, rows, notice) {
    var top = notice ? '<div class="notice" role="status">' + esc(notice) + "</div>" : "";
    var signedOut = !window.CrossfadeAuth.user();
    if (signedOut) {
      top += '<div class="card" id="made-signin">' + stateBlock("Sign in to see playlists you made",
        "Your friends never need to sign in.", signInButton()) + "</div>";
    }
    if (linkMode && !rows.some(function (r) { return r.code === linkMode.code; })) linkMode = null;
    if (!rows.length) {
      box.innerHTML = top + (signedOut ? "" : '<div class="card">' + stateBlock("No playlists yet",
        "Links you make on Create, and friends' links you open, show up here.",
        '<a class="btn quiet" href="#/create">Make a link</a>') + "</div>");
      if (signedOut) wireSignIn(box);
      return;
    }

    // While one row is being changed, the others wait, so a half-typed name can't be lost.
    var busy = linkMode ? " disabled" : "";
    box.innerHTML = top + '<div class="card"><ul class="list" id="my-links-list">' + rows.map(function (r) {
      var editing = linkMode && linkMode.code === r.code ? linkMode : null;
      // ADR 0028: cover, name, Playlist · owner, like a music app's library row.
      var owner = (r.report && r.report.owner) || "";
      // ADR 0034: a friend's link opens its friend page, and isn't yours to rename or delete.
      if (r.received) {
        return '<li class="row pl-row received-row" data-code="' + esc(r.code) + '">' +
          window.CrossfadeReport.playlistCover({ artwork: r.report.artwork, title: r.title, appleName: r.report.name }, "row-art") +
          '<div class="grow"><a class="title" href="' + esc(recipientUrl(r.code)) + '">' + esc(r.title) + "</a>" +
          '<div class="small muted">' + (r.sample ? "Sample" : "Playlist") + (owner ? " · " + esc(owner) : "") + esc(goesTo(r.destination)) +
          '</div></div><span class="pill sent-pill">Sent to you' + (r.sender ? " by @" + esc(r.sender) : "") + "</span></li>";
      }
      var head = window.CrossfadeReport.playlistCover({ artwork: r.report && r.report.artwork, title: r.title, appleName: r.report && r.report.name }, "row-art") +
        '<div class="grow"><a class="title" href="#/links/' + esc(r.code) + '">' + esc(r.title) + "</a>" +
        '<div class="small muted">Playlist' + (owner ? " · " + esc(owner) : "") + esc(goesTo(r.destination)) +
        " · Made " + esc(formatDate(r.created_at)) + (r.legacy ? " · On this device only" : "") + "</div>";
      var err = editing && editing.error ? '<div class="field-error" role="alert">' + esc(editing.error) + "</div>" : "";

      if (editing && editing.kind === "rename") {
        return '<li class="row link-row" data-code="' + esc(r.code) + '"><form class="grow link-edit" data-rename-form novalidate>' +
          '<label for="rename-' + esc(r.code) + '">New name</label>' +
          '<input id="rename-' + esc(r.code) + '" type="text" value="' + esc(editing.value != null ? editing.value : r.title) + '">' +
          err + '<div class="link-actions"><button class="btn" type="submit">Save</button>' +
          '<button class="btn quiet" type="button" data-cancel>Cancel</button></div></form></li>';
      }
      if (editing && editing.kind === "delete") {
        return '<li class="row link-row" data-code="' + esc(r.code) + '"><div class="grow">' +
          "<div>Delete <b>" + esc(r.title) + "</b>? Anyone you sent it to will see it was removed.</div>" + err +
          '<div class="link-actions"><button class="btn danger" type="button" data-confirm-delete>Delete</button>' +
          '<button class="btn quiet" type="button" data-cancel>Cancel</button></div></div></li>';
      }
      return '<li class="row link-row pl-row" data-code="' + esc(r.code) + '">' + head + "</div>" +
        '<div class="link-actions"><button class="pill" type="button" data-rename' + busy + ">Rename</button>" +
        '<button class="pill warn" type="button" data-delete' + busy + ">Delete</button></div></li>";
    }).join("") + "</ul></div>";
    if (signedOut) wireSignIn(box);

    // A change that hits a link another tab already deleted gets the notice, not a silent empty list.
    var gone = function (code, e) {
      if (e && e.name === "not-found") loadMyLinks(null, linkError(e));
      else loadMyLinks({ code: code, kind: linkMode.kind, value: linkMode.value, error: linkError(e) });
    };

    box.querySelectorAll(".link-row").forEach(function (li) {
      var code = li.getAttribute("data-code");
      var on = function (sel, fn) { var el = li.querySelector(sel); if (el) el.onclick = fn; };
      on("[data-rename]", function () { loadMyLinks({ code: code, kind: "rename" }); focusIn(code); });
      on("[data-delete]", function () {
        loadMyLinks({ code: code, kind: "delete" });
        var b = box.querySelector("[data-confirm-delete]"); if (b) b.focus();
      });
      // Backing out changes nothing, so it redraws at once from the list on screen.
      var backOut = function () { linkMode = null; drawMyLinks(box, rows); };
      on("[data-cancel]", backOut);
      var row = rows.filter(function (x) { return x.code === code; })[0] || {};
      // This browser's copy follows the database, so other tabs on this device redraw too.
      var localToo = function (fn) { try { fn(); } catch (e) { /* no copy here, or already gone */ } };
      on("[data-confirm-delete]", function () {
        if (!row.server) {
          try { window.CrossfadeLinks.remove(code); loadMyLinks(); } catch (e) { gone(code, e); }
          return;
        }
        // ADR 0031: delete marks the link removed online, so the friend's page says so.
        this.disabled = true; // one tap, one request
        window.CrossfadeServer.remove(window.CrossfadeAuth.token(), code).then(function (r) {
          localToo(function () { window.CrossfadeLinks.remove(code); });
          if (!r.ok) loadMyLinks(null, LINK_ERRORS["not-found"]);
          // ADR 0040: the link is gone for your friend; only Spotify's copy is left behind.
          else if (r.spotifyRemoved === false) loadMyLinks(null, "Deleted. Your friend sees it was removed. Spotify didn't remove the playlist itself yet; Crossfade will clear it up.");
          else loadMyLinks();
        }, function (err) {
          loadMyLinks({ code: code, kind: "delete", error: myLinkError(err) });
        });
      });
      if (li.querySelector("[data-cancel]")) li.onkeydown = function (e) {
        if (e.key === "Escape") { e.preventDefault(); backOut(); }
      };
      var form = li.querySelector("[data-rename-form]");
      if (form) form.onsubmit = function (e) {
        e.preventDefault();
        var value = form.querySelector("input").value;
        linkMode.value = value;
        if (!row.server) {
          try { window.CrossfadeLinks.rename(code, value); loadMyLinks(); } catch (err) { gone(code, err); }
          return;
        }
        var problem = window.CrossfadeLinks.checkTitle(value);
        if (problem) { gone(code, { name: problem }); return; }
        // Same name: nothing to change (U-2), so updated_at stays put.
        if (value.trim() === row.title) { loadMyLinks(); return; }
        form.querySelector("button[type=submit]").disabled = true; // one tap, one request
        window.CrossfadeServer.rename(window.CrossfadeAuth.token(), code, value.trim()).then(function (ok) {
          if (!ok) { localToo(function () { window.CrossfadeLinks.remove(code); }); loadMyLinks(null, LINK_ERRORS["not-found"]); return; }
          localToo(function () { window.CrossfadeLinks.rename(code, value); });
          loadMyLinks();
        }, function (err) {
          loadMyLinks({ code: code, kind: "rename", value: value, error: myLinkError(err) });
        });
      };
    });
  }

  function focusIn(code) {
    var input = document.getElementById("rename-" + code);
    if (input) { input.focus(); input.select(); }
  }

  // Another tab changed the saved links. Redraw Home, unless a row here is mid-change:
  // then that row's Save or Delete finds out and says so.
  window.addEventListener("storage", function (e) {
    if (e.key === window.CrossfadeLinks.KEY && !linkMode) loadMyLinks();
  });

  // Recently added and Your numbers: only the signed-in account's own links (ADR 0021).
  // Someone new, or signed out, sees the empty states. TODO(W10): real data. Phase 10 reads
  // the sender's own rows from the database instead, so they show on every device.
  function loadRecent() {
    var box = document.getElementById("recent");
    var stats = document.getElementById("stats");
    if (!window.CrossfadeAuth.user()) { drawRecent(box, stats, []); return; }
    box.innerHTML = '<div class="card">' + stateBlock("Loading…", "") + "</div>";
    fetchMyLinks().then(function (rows) {
      if (document.getElementById("recent") === box) drawRecent(box, stats, rows);
    }, function () {
      if (document.getElementById("recent") !== box) return;
      stats.innerHTML = '<div class="card">' + stateBlock("No numbers yet", "They come from your saved playlists.") + "</div>";
      box.innerHTML = '<div class="card">' + stateBlock("Couldn't load your playlists",
        "Crossfade couldn't load your saved playlists. Nothing was deleted.",
        '<button class="btn quiet" type="button" id="retry">Try again</button>') + "</div>";
      document.getElementById("retry").onclick = loadRecent;
    });
  }

  function drawRecent(box, stats, rows) {
    rows = rows.map(function (r) {
      var t = (r.report && r.report.tracks) || [];
      return { code: r.code, title: r.title, created_at: r.created_at,
        track_count: typeof r.track_count === "number" ? r.track_count : t.length,
        matched_count: typeof r.matched_count === "number" ? r.matched_count : t.filter(function (x) { return x.tier !== "unmatched"; }).length };
    });
    if (!rows.length) {
      stats.innerHTML = '<div class="card">' + stateBlock("No numbers yet", "Send a playlist and they show up here.") + "</div>";
      box.innerHTML = '<div class="card">' + stateBlock("Nothing added yet",
        "Paste an Apple Music playlist link and it shows up here.",
        '<a class="btn quiet" href="#/create">Send your first playlist</a>') + "</div>";
      return;
    }
    renderStats(stats, rows);
    box.innerHTML = '<div class="grid-cards">' + rows.slice(0, 6).map(function (r) {
      var complete = r.matched_count === r.track_count;
      return '<a class="card playlist-card" href="#/links/' + esc(r.code) + '">' + art("", r.title) +
        '<div class="grow"><div class="title">' + esc(r.title) + "</div>" +
        '<div class="small muted">Added ' + esc(formatDate(r.created_at)) + " · " + esc(r.track_count) + " songs</div>" +
        '<span class="pill ' + (complete ? "good" : "warn") + '" style="margin-top:6px">Matched ' +
        esc(r.matched_count) + " of " + esc(r.track_count) + "</span></div></a>";
    }).join("") + "</div>";
  }

  function renderStats(box, rows) {
    var tracks = 0, matched = 0;
    rows.forEach(function (r) { tracks += r.track_count; matched += r.matched_count; });
    var rate = tracks ? Math.round((matched / tracks) * 100) + "%" : "—";
    box.innerHTML =
      '<div class="stat"><span class="stat-n">' + rows.length + '</span><span class="stat-l">Playlists sent</span></div>' +
      '<div class="stat"><span class="stat-n">' + matched + '</span><span class="stat-l">Songs matched</span></div>' +
      '<div class="stat"><span class="stat-n">' + rate + '</span><span class="stat-l">Match rate</span></div>';
  }

  function loadCharts() {
    var newBox = document.getElementById("new-songs");
    var songBox = document.getElementById("top-songs");
    var albumBox = document.getElementById("top-albums");
    var retry = function (id) {
      return '<button class="btn quiet" type="button" data-retry="' + id + '">Try again</button>';
    };
    var chartError = function (box) {
      box.innerHTML = '<div class="card">' + stateBlock("Couldn't load Apple's chart",
        "This comes from Apple, not Crossfade. Your playlists aren't affected.", retry("charts")) + "</div>";
      box.querySelector("[data-retry]").onclick = loadCharts;
    };

    // The top 100, so New this week finds more than the handful of new songs in the top 25.
    // Top songs still shows only the first 10.
    fetchChart("topsongs", 100).then(function (songs) {
      if (!document.body.contains(songBox)) return;
      var cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
      var fresh = songs.filter(function (s) { return new Date(s.released).getTime() >= cutoff; });

      newBox.innerHTML = fresh.length
        ? '<div class="hscroll">' + fresh.slice(0, 12).map(function (s) {
            return '<a class="song-card" href="' + esc(spotifySearchUrl(s)) + '" target="_blank" rel="noopener" aria-label="' +
              esc(s.title) + ", " + esc(s.artist) + ', open in Spotify">' + art(s.art, s.title) +
              '<div class="title">' + esc(s.title) + '</div><div class="small muted ellipsis">' + esc(s.artist) + "</div></a>";
          }).join("") + "</div>"
        : '<div class="card">' + stateBlock("Nothing new in this week's chart",
            "None of the top songs came out in the last 14 days.") + "</div>";

      songBox.innerHTML = songs.length
        ? '<ol class="list ranked">' + songs.slice(0, 10).map(function (s, i) {
            return '<li class="song"><a class="row song-link" href="' + esc(spotifySearchUrl(s)) + '" target="_blank" rel="noopener" aria-label="' +
              esc(s.title) + ", " + esc(s.artist) + ', open in Spotify"><span class="rank">' + (i + 1) + "</span>" + art(s.art, s.title) +
              '<div class="grow"><div class="title">' + esc(s.title) + '</div><div class="small muted ellipsis">' + esc(s.artist) + "</div></div></a></li>";
          }).join("") + "</ol>"
        : stateBlock("The chart is empty", "Apple didn't return any songs this time.");
    }).catch(function () {
      if (!document.body.contains(songBox)) return;
      chartError(newBox);
      songBox.innerHTML = stateBlock("Couldn't load Apple's chart", "Try again in a moment.");
    });

    fetchChart("topalbums", 12).then(function (albums) {
      if (!document.body.contains(albumBox)) return;
      albumBox.innerHTML = albums.length
        ? '<div class="hscroll">' + albums.map(function (a) {
            // ADR 0022: albums open Spotify's search too, like songs, not Apple Music.
            return '<a class="song-card" href="' + esc(spotifySearchUrl(a)) + '" target="_blank" rel="noopener" aria-label="' +
              esc(a.title) + ", " + esc(a.artist) + ', open in Spotify">' + art(a.art, a.title) +
              '<div class="title">' + esc(a.title) + '</div><div class="small muted ellipsis">' + esc(a.artist) + "</div></a>";
          }).join("") + "</div>"
        : '<div class="card">' + stateBlock("No albums right now", "Apple didn't return any albums this time.") + "</div>";
    }).catch(function () {
      if (!document.body.contains(albumBox)) return;
      chartError(albumBox);
    });
  }

  // ADR 0038: what was pasted, the same way the server reads it (create-link/sources.ts):
  // a US Apple Music playlist link (PRD R1), a YouTube or YouTube Music playlist link, or songs
  // copied from Spotify. Returns { from } or { error }. The server checks again.
  var SOURCE_ERR = {
    notLink: "Paste an Apple Music or YouTube playlist link, or songs copied from Spotify.",
    notUs: "Crossfade only handles US Apple Music links.",
    spotifyPlaylist: "Spotify doesn't let apps read a playlist link. On a computer, open the playlist in Spotify, select all its songs (Ctrl+A or ⌘A), copy them, and paste them here.",
    tooMany: "That's more than 100 songs. Crossfade handles up to 100.",
  };
  function checkSource(raw) {
    var text = String(raw || "").trim();
    var ids = text.match(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/|spotify:track:)[A-Za-z0-9]{22}/g);
    if (ids) return ids.length > 100 ? { error: SOURCE_ERR.tooMany } : { from: "spotify", count: ids.length };
    if (/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:playlist|album)\/|spotify:(?:playlist|album):/.test(text)) return { error: SOURCE_ERR.spotifyPlaylist };
    var url;
    try { url = new URL(text.split(/\s+/)[0]); } catch (e) { return { error: SOURCE_ERR.notLink }; }
    var host = url.hostname.replace(/^www\.|^m\./, "");
    if (!/^https?:$/.test(url.protocol)) return { error: SOURCE_ERR.notLink };
    if (host === "music.apple.com") {
      var parts = url.pathname.split("/").filter(Boolean); // [storefront, "playlist", slug, id]
      if (parts[1] !== "playlist") return { error: SOURCE_ERR.notLink };
      return parts[0] === "us" ? { from: "apple" } : { error: SOURCE_ERR.notUs };
    }
    if (host === "youtube.com" || host === "music.youtube.com" || host === "youtu.be") {
      return /^[A-Za-z0-9_-]{10,64}$/.test(url.searchParams.get("list") || "") ? { from: "youtube" } : { error: SOURCE_ERR.notLink };
    }
    return { error: SOURCE_ERR.notLink };
  }

  // " · To Apple Music" on a list row for links that don't go to Spotify (ADR 0038).
  function goesTo(destination) {
    return destination === "apple" || destination === "youtube" ? " · To " + window.CrossfadeReport.appName(destination) : "";
  }

  // Links made today in this browser. Deleted links don't count here; on the server they will.
  function linksToday() {
    var today = new Date().toDateString();
    try {
      return window.CrossfadeLinks.list().filter(function (r) { return new Date(r.created_at).toDateString() === today; }).length;
    } catch (e) { return 0; }
  }

  function renderCreate() {
    view.innerHTML =
      "<h1>Create</h1>" +
      '<p class="muted">Turn a playlist into one your friend can play in the app they use.</p>' +
      '<div id="create-body"></div>';

    var body = document.getElementById("create-body");
    if (!window.CrossfadeAuth.user()) {
      body.innerHTML = '<div class="card" id="create-signin">' + stateBlock("Sign in to make a link",
        "Your friend won't need to sign in to play it.", signInButton()) + "</div>";
      wireSignIn(body);
      return;
    }
    body.innerHTML =
      '<form class="card" id="create-form" novalidate>' +
        '<label for="title">Playlist name</label>' +
        '<input id="title" type="text" autocomplete="off" placeholder="What your friend will see">' +
        '<div class="field-error" id="title-error" role="alert"></div>' +
        '<label for="link">Playlist link, or songs from Spotify</label>' +
        // A text box, not a one-line field: songs copied from Spotify paste as one link per line.
        '<textarea id="link" rows="2" autocomplete="off" spellcheck="false" placeholder="Apple Music or YouTube playlist link"></textarea>' +
        '<div class="field-error" id="link-error" role="alert"></div>' +
        '<p class="small muted" id="link-from" role="status" style="margin:4px 0 0"></p>' +
        // ADR 0038: where it goes. The app it came from can't be picked.
        '<fieldset class="send-to" id="send-to"><legend>Send to</legend>' +
          ["spotify", "apple", "youtube"].map(function (k) {
            return '<label class="send-opt"><input type="radio" name="to" value="' + k + '"' + (k === "spotify" ? " checked" : "") + ">" +
              "<span>" + esc(window.CrossfadeReport.appName(k)) + "</span></label>";
          }).join("") +
        "</fieldset>" +
        '<div style="margin-top:18px"><button class="btn block" type="submit">Create link</button></div>' +
        '<details class="small muted" style="margin-top:12px" id="how-to-copy"><summary>Where do I get the link?</summary>' +
          "<p><b>Apple Music:</b> open the playlist, tap Share, then Copy Link.</p>" +
          "<p><b>YouTube or YouTube Music:</b> open the playlist, tap Share, then Copy link. It has to be public or unlisted.</p>" +
          "<p><b>Spotify:</b> Spotify doesn't let apps read playlist links. On a computer, open the playlist, click a song, " +
          "press Ctrl+A (⌘A on a Mac) to select them all, then Ctrl+C (⌘C), and paste here.</p></details>" +
      "</form>" +
      '<div id="create-result"></div>';

    var prefill = storage("crossfade-prefill");
    if (prefill) { document.getElementById("link").value = prefill; storage("crossfade-prefill", null); }

    // As the link is typed: say what it is, and grey out its own app under Send to.
    var linkBox = document.getElementById("link");
    function showSource() {
      var c = checkSource(linkBox.value), from = c.from || null;
      document.getElementById("link-from").textContent = !from ? "" : from === "spotify"
        ? c.count + (c.count === 1 ? " song" : " songs") + " from Spotify"
        : "A playlist from " + window.CrossfadeReport.appName(from);
      var radios = document.querySelectorAll('#send-to input[name="to"]');
      radios.forEach(function (r) { r.disabled = r.value === from; });
      var picked = document.querySelector('#send-to input[name="to"]:checked');
      if (!picked || picked.disabled) {
        var first = [].filter.call(radios, function (r) { return !r.disabled; })[0];
        if (first) first.checked = true;
      }
    }
    linkBox.addEventListener("input", showSource);
    showSource();

    document.getElementById("create-form").onsubmit = function (e) {
      e.preventDefault();
      var title = document.getElementById("title").value;
      var link = document.getElementById("link").value;
      var to = (document.querySelector('#send-to input[name="to"]:checked') || { value: "spotify" }).value;
      var titleErr = document.getElementById("title-error");
      var linkErr = document.getElementById("link-error");
      var result = document.getElementById("create-result");
      var submit = e.target.querySelector("button[type=submit]");
      titleErr.textContent = linkErr.textContent = result.innerHTML = "";

      // Signed out in another tab since this form opened: back to the sign-in card.
      if (!window.CrossfadeAuth.user()) { renderCreate(); return; }

      // Every field error shows at once. Focus goes to the first in PRD R1 order:
      // link format, then the name. Sign-in replaced the passcode (ADR 0019).
      var titleProblem = window.CrossfadeLinks.checkTitle(title);
      var problems = [
        [checkSource(link).error, linkErr, "link"],
        [titleProblem && linkError({ name: titleProblem }), titleErr, "title"],
      ].filter(function (p) { return p[0]; });
      problems.forEach(function (p) { p[1].textContent = p[0]; });
      if (problems.length) { document.getElementById(problems[0][2]).focus(); return; }

      // ADR 0019: 10 links a day per account. TODO(W10): real data. create-link counts
      // them on the server; until it deploys, this counts the links saved in this browser.
      if (linksToday() >= window.CrossfadeAuth.DAILY_LIMIT) {
        result.innerHTML = '<div class="notice error" id="limit-error">You\'ve made ' + window.CrossfadeAuth.DAILY_LIMIT +
          " links today. You can make more tomorrow.</div>";
        return;
      }

      if (DEMO === "error") {
        result.innerHTML = '<div class="notice error">Something failed on Apple Music\'s side. ' +
          "Nothing was sent. Try again.</div>";
        return;
      }
      // Saves the link on this device (ADR 0010). reportHtml is the build report shown above it.
      var form = e.target;
      // serverCode: the code Crossfade's database saved the link under (ADR 0029). This browser
      // keeps a copy so Playlists and Home show it straight away.
      function saveLink(report, reportHtml, serverCode) {
        var made, earlier = [];
        var copyFailed = false;
        try {
          earlier = window.CrossfadeLinks.samePlaylist(link);
          made = window.CrossfadeLinks.create(title, link, report, serverCode);
        } catch (err) {
          // Saved online already (ADR 0029): the link works, only this browser's copy failed.
          if (!serverCode) {
            result.innerHTML = '<div class="notice error">' + esc(linkError(err)) + "</div>";
            return;
          }
          copyFailed = true;
          made = { code: serverCode, title: String(title || "").trim() || report.name, server: true };
        }
        var url = recipientUrl(made.code);
        result.innerHTML = (reportHtml || "") + '<div class="card" id="made-link"><a class="title" href="#/links/' + esc(made.code) + '"><strong>' + esc(made.title) + "</strong></a>" +
          '<p class="small" style="margin:6px 0"><a id="made-url" href="' + esc(url) + '">' + esc(url) + "</a></p>" +
          '<button class="btn quiet" type="button" id="share-made"><span aria-hidden="true">↗</span>&nbsp;Share</button> ' +
          '<span class="small muted" id="copy-msg" role="status"></span>' +
          (copyFailed ? '<div class="notice" id="copy-failed" style="margin-top:12px">Saved online, so the link works. This browser couldn\'t keep its own copy, so it may not show under Playlists here.</div>' : "") +
          (made.server ? '<p class="small muted" style="margin:10px 0 0">Your friend opens this on any phone, and plays it in ' +
            esc(window.CrossfadeReport.appName(report.to)) + " without signing in.</p>"
            : '<div class="notice" style="margin-top:12px"><b>Sample link.</b> It opens on this device only.</div>') +
          (earlier.length ? '<div class="notice" style="margin-top:8px">You already had a link for this playlist (<b>' +
            esc(earlier[0].title) + "</b>). This is a separate one with its own code. Delete either on Home.</div>" : "") +
          "</div>";
        wireShare(document.getElementById("share-made"), document.getElementById("copy-msg"), made.title, url);
        // Create stays off until something is typed, so a double tap can't replace the new link with an error.
        form.reset();
        submit.disabled = true;
        form.oninput = function () { submit.disabled = false; form.oninput = null; };
      }

      // ADR 0029: match on the server, then the edit screen, then Create playlist.
      submit.disabled = true;
      var token = window.CrossfadeAuth.token();
      var buildId = crypto.randomUUID();
      var progress = showProgress(result, token, buildId);
      window.CrossfadeServer.match(token, link, buildId, to).then(function (m) {
        progress.stop();
        submit.disabled = false;
        editDraft(result, m, title, function (pub) {
          saveLink(Object.assign({}, pub.report, { spotify_playlist_id: pub.spotify_playlist_id || null }), buildReport(pub.report), pub.code);
        });
      }, function (err) {
        progress.stop();
        submit.disabled = false;
        result.innerHTML = '<div class="notice error" id="build-error" role="alert">' + esc(serverError(err)) + "</div>";
      });
    };
  }

  // What to tell the sender when a server call fails. The server's own wording comes first:
  // it already names whose side failed (PRD R1).
  function serverError(err) {
    if (err && err.name === "signed-out") return "Your sign-in ran out. Sign in again, then try once more.";
    if (err && err.message && err.name !== "network" && err.name !== "not-configured") return err.message;
    return "Couldn't reach Crossfade. Check your connection and try again. Nothing was sent.";
  }

  // PRD R1's progress lines while the server matches, read from get_build every second.
  function showProgress(box, token, buildId) {
    var stopped = false, timer = null;
    var line = function (text) {
      box.innerHTML = '<div class="card" id="build-progress" role="status" aria-live="polite"><strong>' + esc(text) + "</strong></div>";
    };
    line("Reading playlist…");
    var tick = function () {
      if (stopped) return;
      window.CrossfadeServer.getBuild(token, buildId).then(function (b) {
        if (!stopped && b && b.total > 0 && b.status === "running") line("Matching " + b.done + " of " + b.total + "…");
      }, function () { /* the match call reports failures; a missed progress read isn't one */ })
        .then(function () { if (!stopped) timer = setTimeout(tick, 1000); });
    };
    timer = setTimeout(tick, 800);
    return { stop: function () { stopped = true; clearTimeout(timer); } };
  }

  // ADR 0029: the report, editable. Leave songs out, search Spotify to add some, then
  // Create playlist. Nothing reaches Spotify until that tap. onPublished gets publish-link's answer.
  // opts (ADR 0032, editing a link already sent): { saveLabel, savingLabel, intro,
  // save(removePositions, addIds) → Promise, onCancel }. Without it, the button publishes.
  function editDraft(box, m, title, onPublished, opts) {
    opts = opts || {};
    var R = window.CrossfadeReport, draft = m.report, token = window.CrossfadeAuth.token();
    var removed = {}, added = [], found = null, searchNote = "", draftError = "", busy = false, lastQuery = "";
    // ADR 0038: sent to Apple Music or YouTube Music, songs can be left out but not searched for
    // and added: the song search is Spotify's.
    var to = draft.to || "spotify", toSpotify = to === "spotify", app = R.appName(to);

    function kept() {
      return draft.tracks.filter(function (t) { return !removed[t.position]; }).concat(added.map(function (s) {
        return { tier: "added", title: s.title, artist: s.artists, spotify: { id: s.id, title: s.title, artists: s.artists },
          artwork: s.artwork, duration_ms: s.duration_ms, addedBy: "you" };
      }));
    }
    function goingIn() { return kept().filter(function (t) { return toSpotify ? t.spotify : t.tier !== "unmatched" && R.destUrl(t, to); }).length; }

    function songRow(t, action, label, note, off) {
      return '<li class="row edit-row' + (off ? " left-out" : "") + '">' + R.cover(t.artwork, "row-art") +
        '<div class="grow"><div class="title">' + esc(t.title) + '</div><div class="small muted">' + esc(t.artist) + "</div>" +
        (note ? '<div class="small' + (off ? "" : " muted") + '">' + note + "</div>" : "") + "</div>" +
        '<span class="time small muted">' + esc(R.time(t.duration_ms)) + "</span>" +
        '<button class="pill" type="button" ' + action + ">" + esc(label) + "</button></li>";
    }

    function render() {
      var list = kept(), n = goingIn();
      var rows = draft.tracks.map(function (t) {
        var off = !!removed[t.position];
        var note = off ? "Left out" : t.tier === "added" ? "Added" : t.tier === "unmatched" || !toSpotify && !R.destUrl(t, to)
            ? "Not found on " + esc(app) + " (US)" + (toSpotify && t.near ? " · Spotify has " + esc(t.near.title) : "")
          : toSpotify && t.spotify && t.spotify.title !== t.title ? "On Spotify: " + esc(t.spotify.title) + " · " + esc(t.spotify.artists)
          : to === "apple" && t.dest && t.dest.title !== t.title ? "On Apple Music: " + esc(t.dest.title) + " · " + esc(t.dest.artists)
          : to === "youtube" && t.tier !== "close" ? "Not matched · opens a YouTube Music search" : "";
        return songRow(t, 'data-toggle="' + esc(t.position) + '"', off ? "Put back" : "Remove", note, off);
      }).join("");
      var addedRows = added.map(function (s, i) {
        return songRow({ title: s.title, artist: s.artists, artwork: s.artwork, duration_ms: s.duration_ms }, 'data-unadd="' + i + '"', "Remove", "Added by you", false);
      }).join("");
      var results = found ? (found.length ? '<ul class="list" id="song-results">' + found.map(function (s, i) {
        var have = added.some(function (a) { return a.id === s.id; });
        return '<li class="row">' + R.cover(s.artwork, "row-art") + '<div class="grow"><div class="title">' + esc(s.title) +
          '</div><div class="small muted">' + esc(s.artists) + (s.explicit ? " · Explicit" : "") + "</div></div>" +
          '<span class="time small muted">' + esc(R.time(s.duration_ms)) + "</span>" +
          '<button class="pill" type="button" data-add="' + i + '"' + (have ? " disabled" : "") + ">" + (have ? "Added" : "+ Add") + "</button></li>";
      }).join("") + "</ul>" : '<p class="small muted" id="song-results">No songs found for that.</p>') : "";

      var unchanged = opts.save && !added.length && !Object.keys(removed).some(function (k) { return removed[k]; });
      var what = toSpotify ? "playlist" : "link";
      box.innerHTML = '<div class="card" id="build-report">' + reportSummary({ tracks: list, to: to }) +
        '<div class="draft-actions"><button class="btn" type="button" id="publish"' + (n === 0 || busy || unchanged ? " disabled" : "") + ">" +
          (busy ? (opts.savingLabel || "Creating " + what + "…") : (opts.saveLabel || "Create " + what)) + "</button>" +
          (opts.onCancel ? '<button class="btn quiet" type="button" id="edit-cancel">Cancel</button>' : "") +
          '<span class="small muted" id="draft-count">' + n + (n === 1 ? " song goes" : " songs go") + " in the " + what + "</span></div>" +
        '<div class="field-error" id="draft-error" role="alert">' + esc(draftError) + "</div>" +
        (m.publishable ? "" : '<p class="small">None of these songs were found on ' + esc(app) + " (US)." +
          (toSpotify ? " Add songs below to make a playlist anyway." : "") + "</p>") +
        '<p class="small muted">' + esc(opts.intro || (toSpotify ? "Tap Remove to leave a song out, or search to add one. Nothing reaches Spotify until you tap Create playlist."
          : "Tap Remove to leave a song out. Nothing is sent until you tap Create link.")) + "</p>" +
        // Search sits above the list, so adding a song doesn't mean scrolling past every song.
        (toSpotify ? '<form id="song-search" class="song-search" role="search"><label for="song-q">Add a song from Spotify</label>' +
          '<div class="search-row"><input id="song-q" type="search" autocomplete="off" placeholder="Song or artist" value="' + esc(lastQuery) + '">' +
          '<button class="btn quiet" type="submit">Search</button></div>' +
          '<div class="field-error" id="search-error" role="alert">' + esc(searchNote) + "</div></form>" + results : "") +
        (added.length ? '<h3 class="small" style="margin:14px 0 4px">Songs you added</h3><ol class="list" id="added-tracks">' + addedRows + "</ol>" : "") +
        '<details open><summary class="small">All ' + esc(draft.tracks.length) + (opts.save ? " songs in the " + what : " songs from " + esc(R.appName(draft.from || "apple"))) + "</summary>" +
          '<ol class="list" id="draft-tracks">' + rows + "</ol></details>" +
        "</div>";
      wire();
    }

    function wire() {
      box.querySelectorAll("[data-toggle]").forEach(function (b) {
        b.onclick = function () { var p = Number(b.getAttribute("data-toggle")); removed[p] = !removed[p]; draftError = ""; render(); };
      });
      box.querySelectorAll("[data-unadd]").forEach(function (b) {
        b.onclick = function () { added.splice(Number(b.getAttribute("data-unadd")), 1); render(); };
      });
      box.querySelectorAll("[data-add]").forEach(function (b) {
        b.onclick = function () {
          var s = found[Number(b.getAttribute("data-add"))];
          if (added.length >= 50) { searchNote = "You can add up to 50 songs."; render(); return; }
          if (!added.some(function (a) { return a.id === s.id; })) added.push(s);
          draftError = ""; render();
        };
      });
      var searchForm = document.getElementById("song-search");
      if (searchForm) searchForm.onsubmit = function (e) {
        e.preventDefault();
        var q = document.getElementById("song-q").value.trim();
        lastQuery = q;
        if (!q) { searchNote = "Type a song or an artist to search."; found = null; render(); return; }
        searchNote = "Searching…"; render();
        window.CrossfadeServer.search(token, q).then(function (r) {
          found = (r && r.songs) || []; searchNote = ""; render();
          var q2 = document.getElementById("song-q"); if (q2) q2.focus();
        }, function (err) { found = null; searchNote = serverError(err); render(); });
      };
      var cancel = document.getElementById("edit-cancel");
      if (cancel) cancel.onclick = opts.onCancel;
      document.getElementById("publish").onclick = function () {
        if (busy) return;
        busy = true; draftError = ""; render();
        var remove = Object.keys(removed).filter(function (k) { return removed[k]; }).map(Number);
        var ids = added.map(function (s) { return s.id; });
        (opts.save ? opts.save(remove, ids) : window.CrossfadeServer.publish(token, m.build_id, title, remove, ids)).then(function (pub) {
          busy = false; onPublished(pub);
        }, function (err) { busy = false; draftError = serverError(err); render(); });
      };
    }

    render();
  }

  // PRD R3: the headline, the misses by name, then every song (report-view.js).
  function reportSummary(report) {
    var R = window.CrossfadeReport;
    var to = report.to || "spotify";
    var missing = report.tracks.filter(function (t) { return t.tier === "unmatched"; });
    return '<h2 style="margin:0" id="match-headline">' + esc(R.headline(report.tracks, to)) + "</h2>" +
      (missing.length ? '<p class="small muted" style="margin:4px 0 8px">Not on ' + esc(R.appName(to)) + ": " +
        missing.map(function (t) { return esc(t.title); }).join(", ") + "</p>" : "");
  }

  function buildReport(report) {
    return '<div class="card" id="build-report">' +
      // Create can't read the pasted link yet, so every link gets this one recorded run (ADR 0015).
      (report.sample ? '<div class="notice" style="margin-bottom:12px">Crossfade can\'t read your link yet, so this shows a real run of <b>' +
        esc(report.name) + "</b> instead.</div>" : "") +
      reportSummary(report) +
      '<details><summary class="small">All ' + esc(report.tracks.length) + " songs</summary>" +
      window.CrossfadeReport.list(report.tracks, report.to) + "</details></div>";
  }

  // A link you made: its songs, each opening in Spotify.
  function renderLink(code) {
    var link;
    try { link = window.CrossfadeLinks.get(code); } catch (e) { link = undefined; }
    // ADR 0031: a link made on another device has no copy here. Load it from the database,
    // but only if it's one of yours (my_links); a friend's link opens on their page instead.
    if ((!link || link.server) && window.CrossfadeAuth.user()) {
      view.innerHTML = '<a class="back" href="#/playlists">‹ Playlists</a><div class="card">' + stateBlock("Loading…", "") + "</div>";
      Promise.all([fetchMyLinks(), window.CrossfadeServer.getLink(code)]).then(function (r) {
        var row = r[0].filter(function (x) { return x.code === code; })[0], d = r[1];
        if (location.hash !== "#/links/" + code) return;
        if (!row || !d || d.removed) { drawLink(code, null); return; }
        drawLink(code, { code: code, title: row.title, server: true, report: Object.assign({}, row.report, {
          tracks: window.CrossfadeReport.fromRows(d.tracks, d.sender) }) });
        // The database is right; bring this browser's copy up to date for Home and other tabs.
        if (link && link.title !== row.title) { try { window.CrossfadeLinks.rename(code, row.title); } catch (e) { /* fine */ } }
      }, function () { drawLinkError(); });
      return;
    }
    if (link === undefined) { drawLinkError(); return; }
    drawLink(code, link);
  }

  function drawLinkError() {
    view.innerHTML = '<a class="back" href="#/playlists">‹ Playlists</a><div class="card">' + stateBlock("Couldn't open this link",
      "Crossfade couldn't load it. Nothing was deleted.",
      '<button class="btn quiet" type="button" onclick="location.reload()">Try again</button>') + "</div>";
  }

  function drawLink(code, link) {
    if (!link || link.deleted_at) {
      view.innerHTML = '<a class="back" href="#/playlists">‹ Playlists</a><div class="card">' + stateBlock(
        link ? "You deleted this link" : "That link isn't here", link ? "Anyone you sent it to sees it was removed." : "It isn't one of your links, or it was deleted.",
        '<a class="btn quiet" href="#/create">Make a link</a>') + "</div>";
      return;
    }
    var url = recipientUrl(link.code);
    var report = link.report;
    var to = (report && report.to) || "spotify";
    var btn = report ? window.CrossfadeReport.playButton(to, report.spotify_playlist_id, report.tracks, link.title) : null, play = btn && btn.url;
    var hasSongs = !!(report && report.tracks.length);
    view.innerHTML = '<a class="back" href="#/playlists">‹ Playlists</a>' +
      window.CrossfadeReport.header({ name: link.title, appleName: report && report.name, owner: report && report.owner, from: report && report.from, artwork: report && report.artwork, playUrl: play,
        playLabel: btn && btn.label, playId: btn && btn.id,
        share: true, extra: hasSongs ? reportSummary(report) : "",
        // Links saved online (ADR 0029) open anywhere. Older ones lived only in this browser (ADR 0010).
        after: '<p class="small muted pl-sub" id="share-msg" role="status">' + (link.server ? "" :
          "This link was made before Crossfade saved links online, so it opens only on this device.") + "</p>" }) +
      (link.server ? '<div class="edit-songs-bar">' + (hasSongs ? '<button class="btn quiet" type="button" id="edit-songs">Edit songs</button>' : "") +
        '<button class="btn quiet" type="button" id="send-friends">Send to a friend</button>' +
        '<span class="small muted" id="edit-saved" role="status"></span></div><div class="card send-panel" id="send-panel" hidden></div>' : "") +
      '<div class="card" id="link-songs">' + (hasSongs
        ? window.CrossfadeReport.list(report.tracks, to)
        : stateBlock("No songs in this link", "Make a new link to send this playlist with its songs.",
            '<a class="btn quiet" href="#/create">Make a link</a>')) + "</div>";
    wireShare(document.getElementById("share-link"), document.getElementById("share-msg"), link.title, url);
    wireSendToFriends(code);

    // ADR 0032: edit the songs of a link already sent. The friend's link shows the new list.
    var editBtn = document.getElementById("edit-songs");
    if (editBtn) editBtn.onclick = function () {
      var box = document.getElementById("link-songs");
      editBtn.parentNode.style.display = "none";
      document.getElementById("send-panel").hidden = true;
      editDraft(box, { report: { tracks: report.tracks, to: to, from: report.from }, publishable: true }, link.title, function () {
        renderLink(code); // reload from the database, so this page shows what the friend sees
      }, {
        saveLabel: "Save changes", savingLabel: "Saving…",
        intro: to === "spotify" ? "Tap Remove to take a song out, or search to add one. Your friend's link updates when you tap Save changes."
          : "Tap Remove to take a song out. Your friend's link updates when you tap Save changes.",
        // Rows are numbered from 1 on screen; the server counts from 0.
        save: function (remove, ids) {
          return window.CrossfadeServer.edit(window.CrossfadeAuth.token(), code, remove.map(function (p) { return p - 1; }), ids);
        },
        onCancel: function () { renderLink(code); },
      });
    };
  }

  // ADR 0028: the phone's share sheet with the friend's link, or a copy where there isn't one.
  // A cancelled share sheet isn't an error, so it says nothing.
  function wireShare(btn, msg, title, url) {
    if (!btn) return;
    btn.onclick = function () {
      var copy = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () { msg.textContent = "Link copied. Paste it in a text."; },
            function () { msg.textContent = "Couldn't copy. The link is " + url; });
        } else { msg.textContent = "Couldn't copy. The link is " + url; }
      };
      if (navigator.share) {
        navigator.share({ title: title, text: title + " on Crossfade, ready to play in Spotify", url: url })
          .catch(function (e) { if (!e || e.name !== "AbortError") copy(); });
      } else copy();
    };
  }

  // Playlists (ADR 0034): one list of links you made and friends' links you opened.
  // #/playlists/made and #/playlists/received (the old sub-tabs, ADR 0018) open it too.
  function renderPlaylists() {
    view.innerHTML = "<h1>Playlists</h1>" + '<div id="my-links">' + stateBlock("Loading…", "") + "</div>";
    loadMyLinks();
  }

  window.addEventListener("storage", function (e) {
    if (e.key === window.CrossfadeReceived.KEY && document.getElementById("my-links") && !linkMode) loadMyLinks();
  });

  // ---------- friends (ADR 0036) ----------
  // Find people by username or name, ask to be friends, answer requests, remove a friend.
  // Everything goes through Crossfade's database functions; only people with a username exist here.

  var FRIEND_ERRORS = {
    "no-username": "Pick a username first, so they can see who's asking.",
    "not-found": "There's no one with that username anymore.",
    self: "That's you.",
  };
  function friendError(err) {
    if (err && err.name === "signed-out") return "Your sign-in ran out. Sign in again, then try once more.";
    return (err && FRIEND_ERRORS[err.reason]) || "Couldn't reach Crossfade. Nothing changed. Try again.";
  }

  // ADR 0037: "Friends for 3 days", from when the request was accepted.
  function friendsFor(since) {
    var days = Math.floor((Date.now() - new Date(since).getTime()) / 86400000);
    if (!(days >= 0)) return "";
    if (days === 0) return "today";
    if (days < 14) return days + (days === 1 ? " day" : " days");
    if (days < 61) return Math.floor(days / 7) + " weeks";
    if (days < 730) return Math.floor(days / 30.4) + " months";
    return Math.floor(days / 365.25) + " years";
  }
  function friendsLine(since) {
    var span = friendsFor(since);
    return span ? (span === "today" ? "Friends since today" : "Friends for " + span) : "";
  }

  function personRow(p, actions, extra) {
    var name = p.display_name || p.username;
    return '<li class="row person-row" data-username="' + esc(p.username) + '">' +
      avatar({ name: name, avatar_url: p.avatar_url }, "avatar person-avatar") +
      '<div class="grow"><a class="title" href="#/friends/' + esc(encodeURIComponent(p.username)) + '">' + esc(name) + "</a>" +
      '<div class="small muted">@' + esc(p.username) + (extra ? " · " + esc(extra) : "") + "</div></div>" +
      '<div class="link-actions">' + actions + "</div></li>";
  }
  var pill = function (act, label, cls) { return '<button class="pill' + (cls ? " " + cls : "") + '" type="button" data-act="' + act + '">' + label + "</button>"; };
  var RELATION_ACTION = {
    none: pill("add", "Add friend"),
    requested: '<span class="pill" data-state="requested">Requested</span>',
    incoming: pill("accept", "Accept"),
    friend: '<span class="pill good" data-state="friend">Friends</span>',
  };

  var friendsData = null;   // the last my_friends answer
  var removing = null;      // the username whose Remove is waiting for a yes
  var lastSearch = "";

  function renderFriends() {
    view.innerHTML = "<h1>Friends</h1>" + '<div id="friends">' + stateBlock("Loading…", "") + "</div>";
    var box = document.getElementById("friends");
    if (!window.CrossfadeAuth.user()) {
      box.innerHTML = '<div class="card" id="friends-signin">' + stateBlock("Sign in to find friends",
        "Add friends by their Crossfade username and send them playlists. Anyone can still open a link you text them.", signInButton()) + "</div>";
      wireSignIn(box);
      return;
    }
    removing = null; lastSearch = "";
    loadFriends();
  }

  function loadFriends(notice) {
    var box = document.getElementById("friends");
    if (!box) return;
    var got = DEMO === "empty" ? Promise.resolve({ me: null, friends: [], incoming: [], outgoing: [] })
      : window.CrossfadeServer.myFriends(window.CrossfadeAuth.token());
    got.then(function (d) {
      friendsData = d || { me: null, friends: [], incoming: [], outgoing: [] };
      if (document.getElementById("friends") === box) drawFriends(box, notice);
    }, function (err) {
      box.innerHTML = '<div class="card" id="friends-error">' + stateBlock("Couldn't load your friends",
        err && err.name === "signed-out" ? "Your sign-in ran out. Sign in again to see them." : "Crossfade couldn't reach its database. Try again in a moment.",
        '<button class="btn quiet" type="button" id="friends-retry">Try again</button>') + "</div>";
      document.getElementById("friends-retry").onclick = function () { loadFriends(); };
    });
  }

  function drawFriends(box, notice) {
    var d = friendsData;
    if (!d.me) {
      box.innerHTML = '<div class="card" id="friends-username">' + stateBlock("Pick a username first",
        "Friends find you by your username, and see it on playlists you send them.",
        '<a class="btn" href="#/account">Pick a username</a>') + "</div>";
      return;
    }
    var list = function (rows, actions, extra) {
      return '<div class="card"><ul class="list">' + rows.map(function (p) { return personRow(p, actions(p), extra && extra(p)); }).join("") + "</ul></div>";
    };
    var html = (notice ? '<div class="notice" role="status" id="friends-msg">' + esc(notice) + "</div>" : '<div id="friends-msg" role="status"></div>') +
      '<form class="card people-search" id="people-search" novalidate role="search">' +
        '<label for="people-q">Find people on Crossfade</label>' +
        '<div class="search-row"><input id="people-q" type="search" autocomplete="off" placeholder="Username or name" value="' + esc(lastSearch) + '">' +
        '<button class="btn" type="submit">Search</button></div>' +
        '<div class="small muted">You\'re <b>@' + esc(d.me.username) + "</b>. Friends can find you by that.</div>" +
        '<div id="people-results"></div></form>';
    if (d.incoming.length) {
      html += '<h2>Requests</h2><div id="friend-requests">' + list(d.incoming, function () {
        return pill("accept", "Accept", "good") + pill("decline", "Decline");
      }) + "</div>";
    }
    html += '<h2>Your friends</h2><div id="friend-list">' + (d.friends.length ? list(d.friends, function (p) {
      return removing === p.username ? '<span class="small">Remove?</span>' + pill("confirm-remove", "Remove", "warn") + pill("cancel-remove", "Cancel")
        : pill("remove", "Remove", "warn");
    }, function (p) { return p.since ? friendsLine(p.since) : ""; }) : '<div class="card" id="friends-empty">' + stateBlock("No friends yet",
        "Search for someone above, or tell them your username: @" + d.me.username + ".") + "</div>") + "</div>";
    if (d.outgoing.length) {
      html += '<h2>Requests you sent</h2><div id="friend-outgoing">' + list(d.outgoing, function () { return pill("cancel-request", "Cancel"); }) + "</div>";
    }
    box.innerHTML = html;
    document.getElementById("people-search").onsubmit = function (e) { e.preventDefault(); searchPeople(); };
    if (lastSearch) searchPeople(true);
    box.onclick = function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn || btn.disabled) return;
      var who = btn.closest("[data-username]").getAttribute("data-username");
      friendAction(btn, btn.getAttribute("data-act"), who);
    };
  }

  function friendAction(btn, act, who) {
    if (act === "remove") { removing = who; drawFriends(document.getElementById("friends")); return; }
    if (act === "cancel-remove") { removing = null; drawFriends(document.getElementById("friends")); return; }
    var S = window.CrossfadeServer, t = window.CrossfadeAuth.token();
    var call = act === "add" ? S.addFriend(t, who)
      : act === "accept" ? S.answerFriend(t, who, true)
      : act === "decline" ? S.answerFriend(t, who, false)
      : S.removeFriend(t, who); // confirm-remove, cancel-request
    var said = { add: "Friend request sent to @" + who + ".", accept: "You and @" + who + " are friends now.",
      decline: "Request from @" + who + " declined.", "confirm-remove": "@" + who + " isn't your friend anymore. Links you sent stay sent.",
      "cancel-request": "Request to @" + who + " cancelled." }[act];
    btn.disabled = true; // one tap, one request
    call.then(function (result) {
      removing = null;
      if (act === "add" && result === "friend") said = "You and @" + who + " are friends now. They'd already asked.";
      loadFriends(said);
    }, function (err) {
      btn.disabled = false;
      var msg = document.getElementById("friends-msg");
      if (msg) { msg.className = "notice error"; msg.textContent = friendError(err); }
    });
  }

  function searchPeople(quiet) {
    var input = document.getElementById("people-q"), out = document.getElementById("people-results");
    if (!input || !out) return;
    var q = input.value.trim();
    lastSearch = q;
    if (q.length < 2) {
      out.innerHTML = quiet ? "" : '<div class="field-error" role="alert">Type at least 2 letters of a username or name.</div>';
      return;
    }
    out.innerHTML = '<div class="small muted">Searching…</div>';
    window.CrossfadeServer.searchPeople(window.CrossfadeAuth.token(), q).then(function (rows) {
      if (input.value.trim() !== q) return; // a newer search is on its way
      rows = Array.isArray(rows) ? rows : [];
      out.innerHTML = rows.length ? '<ul class="list" id="people-list">' + rows.map(function (p) {
        return personRow(p, RELATION_ACTION[p.relation] || RELATION_ACTION.none);
      }).join("") + "</ul>"
        : '<div class="small muted" id="people-none">No one found. People show up here once they\'ve picked a Crossfade username.</div>';
    }, function (err) {
      out.innerHTML = '<div class="field-error" role="alert">' + esc(friendError(err)) + "</div>";
    });
  }

  // ---------- a person's profile (ADR 0037): #/friends/<username> ----------
  function renderFriendProfile(username) {
    var back = '<a class="back" href="#/friends">‹ Friends</a>';
    view.innerHTML = back + '<div id="friend-profile">' + stateBlock("Loading…", "") + "</div>";
    if (!window.CrossfadeAuth.user()) { renderFriends(); return; }
    var box = document.getElementById("friend-profile");
    window.CrossfadeServer.friendProfile(window.CrossfadeAuth.token(), username).then(function (p) {
      if (document.getElementById("friend-profile") !== box) return;
      if (!p) {
        box.innerHTML = '<div class="card" id="friend-missing">' + stateBlock("No one has that username",
          "They may have changed it. Search for them on Friends.", '<a class="btn quiet" href="#/friends">Find friends</a>') + "</div>";
        return;
      }
      drawFriendProfile(box, p);
    }, function (err) {
      box.innerHTML = '<div class="card" id="friend-profile-error">' + stateBlock("Couldn't load this profile", friendError(err),
        '<button class="btn quiet" type="button" id="profile-retry">Try again</button>') + "</div>";
      document.getElementById("profile-retry").onclick = function () { renderFriendProfile(username); };
    });
  }

  function drawFriendProfile(box, p) {
    var name = p.display_name || p.username;
    var friend = p.relation === "friend", self = p.relation === "self";
    var since = friend && p.since ? '<div class="friend-since" id="friend-since">Friends since ' + esc(formatDate(p.since)) +
      (friendsFor(p.since) && friendsFor(p.since) !== "today" ? " · " + esc(friendsFor(p.since)) : "") + "</div>" : "";
    var action = self ? '<span class="pill">This is you</span>' : (RELATION_ACTION[p.relation] || RELATION_ACTION.none);
    var html = '<div class="card friend-head person-row" data-username="' + esc(p.username) + '">' +
      avatar({ name: name, avatar_url: p.avatar_url }, "avatar big-avatar") +
      '<div class="grow"><h1 id="friend-name">' + esc(name) + "</h1>" +
      '<div class="muted">@' + esc(p.username) + "</div>" + since +
      (p.bio ? '<p id="friend-bio">' + esc(p.bio) + "</p>" : "") +
      '<div class="link-actions">' + action + "</div></div></div>" +
      '<div id="friend-msg" role="status"></div>';
    html += "<h2>" + (self ? "Your playlists" : "Their playlists") + "</h2>";
    if (!Array.isArray(p.playlists)) {
      html += '<div class="card" id="friend-locked">' + stateBlock("Their playlists show once you're friends",
        p.relation === "requested" ? "You've asked. They'll show here once @" + p.username + " says yes."
          : p.relation === "incoming" ? "@" + p.username + " asked to be friends. Accept to see their playlists."
          : "Add @" + p.username + " as a friend, and their playlists show here once they say yes.") + "</div>";
    } else if (!p.playlists.length) {
      html += '<div class="card" id="friend-no-playlists">' + stateBlock("No playlists yet",
        self ? "Links you make on Create show here for your friends." : "@" + p.username + " hasn't made a Crossfade link yet.") + "</div>";
    } else {
      // Tapping one opens its songs on the friend page. from=profile: not "Sent to you" (they didn't).
      html += '<div class="card"><ul class="list" id="friend-playlists">' + p.playlists.map(function (l) {
        return '<li class="row pl-row friend-pl" data-code="' + esc(l.code) + '">' +
          window.CrossfadeReport.playlistCover({ artwork: l.artwork_url, title: l.title, appleName: l.apple_name }, "row-art") +
          '<div class="grow"><a class="title" href="' + esc(recipientUrl(l.code) + "&from=profile") + '">' + esc(l.title) + "</a>" +
          '<div class="small muted">' + esc(l.track_count) + " songs" + esc(goesTo(l.destination)) + " · Made " + esc(formatDate(l.created_at)) + "</div></div></li>";
      }).join("") + "</ul></div>";
    }
    box.innerHTML = html;
    // Add friend / Accept from here, then show the profile as it is now.
    box.onclick = function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn || btn.disabled) return;
      btn.disabled = true;
      var S = window.CrossfadeServer, t = window.CrossfadeAuth.token(), act = btn.getAttribute("data-act");
      (act === "accept" ? S.answerFriend(t, p.username, true) : S.addFriend(t, p.username)).then(function () {
        renderFriendProfile(p.username);
      }, function (err) {
        btn.disabled = false;
        var msg = document.getElementById("friend-msg");
        if (msg) { msg.className = "notice error"; msg.textContent = friendError(err); }
      });
    };
  }

  // ADR 0036: send one of your links to friends. They find it in Playlists, on any device.
  function wireSendToFriends(code) {
    var btn = document.getElementById("send-friends");
    if (!btn) return;
    btn.onclick = function () {
      var panel = document.getElementById("send-panel");
      panel.hidden = false;
      btn.disabled = true;
      panel.innerHTML = stateBlock("Loading your friends…", "");
      var close = '<button class="btn quiet" type="button" data-close>Close</button>';
      var wireClose = function () {
        var c = panel.querySelector("[data-close]");
        if (c) c.onclick = function () { panel.hidden = true; btn.disabled = false; };
      };
      window.CrossfadeServer.myFriends(window.CrossfadeAuth.token()).then(function (d) {
        var friends = (d && d.friends) || [];
        if (!friends.length) {
          panel.innerHTML = '<div id="send-none">' + stateBlock("No friends yet",
            "Add friends on Crossfade to send them playlists here. You can always Share the link instead.",
            '<a class="btn quiet" href="#/friends">Find friends</a>' + close) + "</div>";
          wireClose();
          return;
        }
        panel.innerHTML = '<form id="send-form" novalidate><div class="small muted">Send to</div><ul class="list send-list">' + friends.map(function (p) {
          return '<li class="row"><label class="send-pick"><input type="checkbox" value="' + esc(p.username) + '"> ' +
            esc(p.display_name || p.username) + ' <span class="small muted">@' + esc(p.username) + "</span></label></li>";
        }).join("") + '</ul><div class="field-error" id="send-error" role="alert"></div>' +
          '<div class="draft-actions"><button class="btn" type="submit" id="send-go" disabled>Send</button>' + close + "</div></form>";
        wireClose();
        var form = document.getElementById("send-form"), go = document.getElementById("send-go");
        var picked = function () { return [].slice.call(form.querySelectorAll("input:checked")).map(function (i) { return i.value; }); };
        form.onchange = function () { go.disabled = !picked().length; };
        form.onsubmit = function (e) {
          e.preventDefault();
          var names = picked();
          if (!names.length) return;
          go.disabled = true; go.textContent = "Sending…";
          window.CrossfadeServer.sendLink(window.CrossfadeAuth.token(), code, names).then(function (n) {
            panel.innerHTML = '<div class="notice" role="status" id="send-done">Sent to ' + esc(n) + (n === 1 ? " friend" : " friends") +
              ". It's in their Playlists.</div>" + close;
            wireClose();
          }, function (err) {
            go.disabled = false; go.textContent = "Send";
            document.getElementById("send-error").textContent = err && err.reason === "not-found"
              ? "This link was deleted, so it can't be sent." : friendError(err);
          });
        };
      }, function (err) {
        panel.innerHTML = '<div id="send-failed">' + stateBlock("Couldn't load your friends", friendError(err), close) + "</div>";
        wireClose();
      });
    };
  }

  function renderSettings() {
    var theme = storage("crossfade-theme") || "system";
    view.innerHTML =
      "<h1>Settings</h1>" +

      '<div class="two-col"><section><h2>Sending</h2>' +
      '<div class="card"><dl class="kv">' +
        "<div><dt>Signing in</dt><dd>With Google, to make links. Your friends never sign in.</dd></div>" +
        "<div><dt>Daily limit</dt><dd>" + window.CrossfadeAuth.DAILY_LIMIT + " links a day</dd></div>" +
        "<div><dt>Region</dt><dd>US Apple Music and US Spotify only</dd></div>" +
        "<div><dt>Playlist size</dt><dd>1 to 100 songs</dd></div>" +
        "<div><dt>Stored on</dt><dd>Crossfade's own Spotify account. Never yours, never your friend's.</dd></div>" +
      "</dl></div>" +

      "</section><section><h2>Appearance</h2>" +
      '<div class="card"><div class="segmented" role="group" aria-label="Theme">' +
        ["system", "light", "dark"].map(function (t) {
          return '<button type="button" data-theme-choice="' + t + '" aria-pressed="' + (theme === t) + '">' +
            t[0].toUpperCase() + t.slice(1) + "</button>";
        }).join("") +
      "</div></div>" +

      "</section><section><h2>What Crossfade can't do</h2>" +
      '<div class="card"><ul class="small" style="margin:0;padding-left:18px">' +
        "<li>Move audio or downloaded songs between apps. Songs are locked to each person's own subscription.</li>" +
        "<li>Set crossfade or transitions. That's a setting in your own music app.</li>" +
        "<li>Play in sync across apps. No music app lets another app control playback timing.</li>" +
        "<li>Match every song. Remixes, live versions, and clean or explicit versions sometimes don't line up.</li>" +
      "</ul></div>" +

      "</section><section><h2>About</h2>" +
      '<div class="card"><dl class="kv"><div><dt>Version</dt><dd>0.1.0 (local)</dd></div>' +
        "<div><dt>Charts</dt><dd>Apple Music's public US chart</dd></div>" +
      "</dl></div></section></div>";

    view.querySelectorAll("[data-theme-choice]").forEach(function (b) {
      b.onclick = function () {
        var t = b.getAttribute("data-theme-choice");
        storage("crossfade-theme", t === "system" ? null : t);
        applyTheme();
        renderSettings();
      };
    });
  }

  // ---------- account (ADR 0019) ----------

  var authError = null; // set when the trip to Google comes back with a failure

  var AUTH_ERRORS = {
    cancelled: "You cancelled signing in with Google. Nothing changed.",
    "not-configured": "Sign-in isn't set up on this copy of Crossfade.",
  };

  function signInButton() {
    return '<button class="btn" type="button" data-sign-in><span class="g-mark" aria-hidden="true">G</span>Sign in with Google</button>';
  }

  function wireSignIn(root) {
    root.querySelectorAll("[data-sign-in]").forEach(function (b) {
      b.onclick = function () {
        b.disabled = true;
        window.CrossfadeAuth.signIn().catch(function (err) {
          authError = err;
          if (location.hash === "#/account") renderAccount(); else location.hash = "#/account";
        });
      };
    });
  }

  function avatar(user, cls) {
    var initial = esc(((user && (user.name || user.email)) || "?").charAt(0).toUpperCase());
    if (user && user.avatar_url) {
      return '<span class="' + cls + '"><img src="' + esc(user.avatar_url) + '" alt="" referrerpolicy="no-referrer" data-initial="' + initial + '"></span>';
    }
    return '<span class="' + cls + '">' + (user ? initial : "&#9786;") + "</span>";
  }

  // A Google photo that won't load falls back to the first letter of the name.
  function fixAvatars(root) {
    root.querySelectorAll("img[data-initial]").forEach(function (img) {
      img.onerror = function () { img.parentNode.textContent = img.getAttribute("data-initial"); };
    });
  }

  function updateAccountIcon() {
    var link = document.getElementById("account-link");
    if (!link) return;
    var user = window.CrossfadeAuth.user();
    link.innerHTML = avatar(user, "avatar small-avatar");
    link.setAttribute("aria-label", user ? "Account: " + (user.name || user.email) : "Sign in");
    fixAvatars(link);
  }

  function renderAccount() {
    var user = window.CrossfadeAuth.user();
    var err = authError;
    authError = null;
    if (err) {
      view.innerHTML = "<h1>Account</h1>" + '<div class="card" id="account-error">' + stateBlock("Couldn't sign in with Google",
        AUTH_ERRORS[err.name] || "Google or Crossfade didn't answer. Nothing changed. Try again.", signInButton()) + "</div>";
      wireSignIn(view);
      return;
    }
    if (!user) {
      view.innerHTML = "<h1>Account</h1>" + '<div class="card" id="account-signed-out">' + stateBlock("You're not signed in",
        "Sign in to make links. Your friends never need to.", signInButton()) + "</div>";
      wireSignIn(view);
      return;
    }
    view.innerHTML = "<h1>Account</h1>" + '<div id="account-body">' + stateBlock("Loading…", "") + "</div>";
    var box = document.getElementById("account-body");
    window.CrossfadeAuth.current().then(function (session) {
      if (!session) { renderAccount(); return null; }
      return window.CrossfadeProfiles.mine(session).then(function (profile) {
        if (!document.body.contains(box)) return;
        if (profile) showProfile(box, session, profile);
        else profileForm(box, session, null);
      });
    }).catch(function (err) {
      if (!document.body.contains(box)) return;
      if (err && err.name === "signed-out") { window.CrossfadeAuth.signOut().then(function () { updateAccountIcon(); renderAccount(); }); return; }
      box.innerHTML = '<div class="card" id="profile-load-error">' + stateBlock("Couldn't load your profile",
        "Crossfade couldn't reach its database. Nothing changed.",
        '<button class="btn quiet" type="button" id="profile-retry">Try again</button>') + "</div>" + signOutButton();
      document.getElementById("profile-retry").onclick = renderAccount;
      wireSignOut(box);
    });
  }

  function signOutButton() { return '<button class="btn quiet" type="button" id="sign-out">Sign out</button>'; }
  function wireSignOut(root) {
    var b = root.querySelector("#sign-out");
    if (b) b.onclick = function () {
      window.CrossfadeAuth.signOut().then(function () { updateAccountIcon(); renderAccount(); });
    };
  }

  // On Netlify a profile is /u/<username> (src/_redirects). The local server has no rewrites.
  function profileUrl(username) {
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return location.origin + (local ? "/u.html?name=" : "/u/") + encodeURIComponent(username);
  }

  function showProfile(box, session, p) {
    var url = profileUrl(p.username);
    var face = { name: p.display_name || p.username, avatar_url: p.avatar_url || session.user.avatar_url };
    box.innerHTML =
      '<div class="card profile" id="account-profile">' + avatar(face, "avatar big-avatar") +
        '<div class="grow"><div class="title" id="account-name">' + esc(face.name) + "</div>" +
        '<div class="muted" id="account-username">@' + esc(p.username) + "</div>" +
        (p.bio ? '<p class="small" id="account-bio" style="margin:6px 0 0">' + esc(p.bio) + "</p>" : "") + "</div></div>" +
      '<div class="card"><p class="small" style="margin:0 0 8px">Your profile link</p>' +
        '<p class="small" style="margin:0 0 10px"><a id="profile-url" href="' + esc(url) + '">' + esc(url) + "</a></p>" +
        '<button class="btn" type="button" id="share-profile">Share profile</button> ' +
        '<button class="btn quiet" type="button" id="edit-profile">Edit profile</button> ' +
        '<span class="small muted" id="share-msg" role="status"></span></div>' +
      '<p class="small muted" id="account-email">Signed in with Google as ' + esc(session.user.email) + ". Only you see this.</p>" +
      signOutButton();
    fixAvatars(box);
    wireSignOut(box);
    document.getElementById("edit-profile").onclick = function () { profileForm(box, session, p); };
    document.getElementById("share-profile").onclick = function () {
      var msg = document.getElementById("share-msg");
      if (navigator.share) {
        navigator.share({ title: face.name + " on Crossfade", url: url }).catch(function () { /* closed the share sheet */ });
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { msg.textContent = "Copied"; },
          function () { msg.textContent = "Copy the link above instead."; });
      } else { msg.textContent = "Copy the link above instead."; }
    };
  }

  var PROFILE_ERRORS = {
    "username-empty": "Pick a username.",
    "username-format": "Use 3 to 20 letters, numbers or _.",
    "name-too-long": "Keep the name to 50 characters or fewer.",
    "bio-too-long": "Keep the bio to 160 characters or fewer.",
    taken: "That username is taken.",
    network: "Couldn't save. Crossfade couldn't reach its database. Nothing changed.",
  };

  // existing is null the first time: then it's the "pick a username" step.
  function profileForm(box, session, existing) {
    var p = existing || { username: "", display_name: session.user.name || "", bio: "" };
    box.innerHTML =
      '<form class="card" id="profile-form" novalidate>' +
        (existing ? "<h2 style=\"margin-top:0\">Edit profile</h2>" :
          '<h2 style="margin-top:0">Pick a username</h2><p class="small muted" style="margin-top:0">It\'s in your profile link, so people can find you.</p>') +
        '<label for="p-username">Username</label>' +
        '<input id="p-username" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="20" value="' + esc(p.username) + '">' +
        '<div class="field-error" id="p-username-error" role="alert"></div>' +
        '<label for="p-name">Display name</label>' +
        '<input id="p-name" type="text" autocomplete="name" value="' + esc(p.display_name) + '">' +
        '<div class="field-error" id="p-name-error" role="alert"></div>' +
        '<label for="p-bio">Bio <span class="small muted" id="p-bio-count"></span></label>' +
        '<textarea id="p-bio" rows="3">' + esc(p.bio) + "</textarea>" +
        '<div class="field-error" id="p-bio-error" role="alert"></div>' +
        '<div class="field-error" id="p-error" role="alert"></div>' +
        '<div style="margin-top:16px"><button class="btn" type="submit">Save</button>' +
        (existing ? ' <button class="btn quiet" type="button" id="p-cancel">Cancel</button>' : "") + "</div>" +
      "</form>" + (existing ? "" : signOutButton());
    wireSignOut(box);
    var bio = document.getElementById("p-bio");
    var count = function () { document.getElementById("p-bio-count").textContent = bio.value.trim().length + "/" + window.CrossfadeProfiles.MAX_BIO; };
    bio.oninput = count; count();
    if (existing) document.getElementById("p-cancel").onclick = function () { showProfile(box, session, existing); };
    document.getElementById("profile-form").onsubmit = function (e) {
      e.preventDefault();
      var submit = e.target.querySelector("button[type=submit]");
      ["p-username-error", "p-name-error", "p-bio-error", "p-error"].forEach(function (id) { document.getElementById(id).textContent = ""; });
      var fields = { username: document.getElementById("p-username").value,
        display_name: document.getElementById("p-name").value, bio: bio.value };
      submit.disabled = true;
      window.CrossfadeProfiles.save(session, fields, existing).then(function (saved) {
        showProfile(box, session, saved);
      }).catch(function (err) {
        submit.disabled = false;
        if (err.fields) {
          var map = { username: "p-username", display_name: "p-name", bio: "p-bio" };
          var firstField = null;
          Object.keys(map).forEach(function (k) {
            if (!err.fields[k]) return;
            document.getElementById(map[k] + "-error").textContent = PROFILE_ERRORS[err.fields[k]];
            if (!firstField) firstField = map[k];
          });
          document.getElementById(firstField).focus();
        } else if (err.name === "taken") {
          document.getElementById("p-username-error").textContent = PROFILE_ERRORS.taken;
          document.getElementById("p-username").focus();
        } else if (err.name === "signed-out") {
          window.CrossfadeAuth.signOut().then(function () { updateAccountIcon(); renderAccount(); });
        } else {
          document.getElementById("p-error").textContent = PROFILE_ERRORS.network;
        }
      });
    };
  }

  // Signed in or out in another tab.
  window.addEventListener("storage", function (e) {
    if (e.key !== window.CrossfadeAuth.KEY) return;
    updateAccountIcon();
    var page = (location.hash.replace(/^#\/?/, "") || "home").split("/")[0];
    if (page === "account" || page === "create") route();
  });

  function renderNotFound() {
    view.innerHTML = '<div class="card">' + stateBlock("This page doesn't exist",
      "The link may be wrong.", '<a class="btn quiet" href="#/home">Go home</a>') + "</div>";
  }

  // ---------- router ----------

  function applyTheme() {
    var t = storage("crossfade-theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
  }

  function route() {
    var parts = (location.hash.replace(/^#\/?/, "") || "home").split("/");
    var page = parts[0];

    // A link's own page sits under Playlists.
    var navPage = page === "links" ? "playlists" : page;
    updateAccountIcon();
    var acct = document.getElementById("account-link");
    if (acct) { if (page === "account") acct.setAttribute("aria-current", "page"); else acct.removeAttribute("aria-current"); }
    document.querySelectorAll(".tab").forEach(function (a) {
      if (a.getAttribute("data-route") === navPage) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    if (page === "home") renderHome();
    else if (page === "playlists") renderPlaylists();
    else if (page === "account") renderAccount();
    else if (page === "create") renderCreate();
    else if (page === "links" && parts[1]) renderLink(parts[1]);
    else if (page === "friends" && parts[1]) renderFriendProfile(decodeURIComponent(parts[1]));
    else if (page === "friends") renderFriends();
    else if (page === "settings") {
      renderSettings();
      if (parts[1]) {
        var target = document.getElementById(parts[1]);
        if (target) { target.scrollIntoView(); return; }
      }
    }
    else renderNotFound();

    window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  }

  // ---------- welcome (ADR 0035): once, for a signed-out visitor's first open ----------
  var WELCOME_KEY = "crossfade-welcome-v1";
  // If this browser won't say, it's treated as seen: better skipped than shown on every open.
  function welcomeSeen() { try { return !!localStorage.getItem(WELCOME_KEY); } catch (e) { return true; } }
  function markWelcomeSeen() { try { localStorage.setItem(WELCOME_KEY, new Date().toISOString()); } catch (e) { /* skipped next time anyway */ } }

  // The mark: two circles sliding into each other, the crossfade.
  var LOGO = '<svg class="logo-mark" viewBox="0 0 120 80" aria-hidden="true" focusable="false">' +
    '<circle class="lm-a" cx="45" cy="40" r="30"/><circle class="lm-b" cx="75" cy="40" r="30"/></svg>';

  function showWelcome() {
    var shell = document.querySelector(".shell");
    var box = document.createElement("div");
    box.className = "welcome";
    box.id = "welcome";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "welcome-title");
    box.innerHTML = '<div class="welcome-inner">' + LOGO +
      '<div class="welcome-name">Crossfade</div>' +
      '<h1 id="welcome-title" class="wl-1">Send an Apple Music playlist to a friend on Spotify</h1>' +
      '<p class="muted wl-1">One link. They tap it and play the whole playlist in Spotify, without retyping a song.</p>' +
      '<ul class="welcome-list wl-2">' +
        "<li><b>Paste</b> a shared Apple Music playlist link</li>" +
        "<li><b>Remove or add songs</b>, then make the playlist</li>" +
        "<li><b>Send one link.</b> Your friend opens it in Spotify, no sign-in</li>" +
        "<li><b>Edit it</b> any time after it's sent</li></ul>" +
      '<div class="welcome-actions wl-3">' + signInButton() +
        '<button class="btn quiet" type="button" id="welcome-skip">Not now</button></div>' +
      '<p class="small muted wl-3">Friends who open your links never need an account.</p></div>';
    document.body.appendChild(box);
    if (shell) shell.inert = true; // the screen underneath can't be tabbed to while this is up

    var close = function () {
      markWelcomeSeen();
      if (shell) shell.inert = false;
      box.classList.add("leaving");
      setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 250);
      view.focus({ preventScroll: true });
    };
    document.getElementById("welcome-skip").onclick = close;
    box.onkeydown = function (e) { if (e.key === "Escape") { e.preventDefault(); close(); } };
    var signBtn = box.querySelector("[data-sign-in]");
    signBtn.onclick = function () {
      signBtn.disabled = true;
      markWelcomeSeen(); // coming back from Google lands on the normal screens
      window.CrossfadeAuth.signIn().catch(function (err) {
        // Same as every other sign-in button: Account says what went wrong.
        authError = err;
        if (location.hash !== "#/account") history.replaceState(null, "", "#/account");
        close();
        route();
      });
    };
    signBtn.focus();
  }

  // The first screen draws underneath, so Not now shows it at once.
  function start() {
    route();
    if (DEMO === "welcome" || (!window.CrossfadeAuth.user() && !welcomeSeen())) showWelcome();
  }

  applyTheme();
  window.addEventListener("hashchange", route);
  // Coming back from Google: finish signing in before the first screen draws.
  // Otherwise refresh an old session, so the icon shows who's signed in.
  // A slow network can't hold the first screen back for more than 5 seconds.
  view.innerHTML = stateBlock("Loading…", "");
  Promise.race([
    window.CrossfadeAuth.finishSignIn().then(function (s) { return s || window.CrossfadeAuth.current(); }),
    new Promise(function (resolve) { setTimeout(resolve, 5000); }),
  ]).catch(function (err) { authError = err; }).then(start);
})();
