// Other directions (ADR 0038): Create's "Send to" picker, and links sent to Apple Music and
// YouTube Music, on the sender's pages and the friend's. The server is FAKE (server-stub.js).
// Run all checks with node tests/e2e/run.js, or: node tests/e2e/directions.js http://127.0.0.1:8000
const { chromium } = require("playwright");
const { signedIn, pastWelcome } = require("./signed-in");
const { stubServer, finishBuild, calls } = require("./server-stub");
const BASE = process.argv[2] || "http://127.0.0.1:8000";
const results = [];
const check = (id, ok, detail) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + id + " :: " + detail); };
const txt = (s) => (s || "").replace(/\s+/g, " ").trim();

const APPLE = "https://music.apple.com/us/playlist/70-degrees-out/pl.u-LdbqEzvu2jzpe8D";
const ID = (n) => "Sp0tifySong" + String(n).padStart(11, "0");
const SPOTIFY_SONGS = [1, 2, 3].map((n) => "https://open.spotify.com/track/" + ID(n)).join("\n");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const sender = async () => {
    const p = await (await signedIn(await browser.newContext())).newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    return p;
  };
  const picker = (p) => p.evaluate(() => [...document.querySelectorAll('#send-to input[name="to"]')].map((r) =>
    r.value + (r.checked ? "*" : "") + (r.disabled ? "-" : "")).join(" "));
  // Create a link from `link` to `to`, through the review step, and return the friend's URL.
  const make = async (p, link, to, title) => {
    await p.goto(BASE + "/#/create"); await p.waitForSelector("#create-form");
    await p.fill("#title", title); await p.fill("#link", link);
    if (to) await p.check('#send-to input[value="' + to + '"]');
    await p.click("#create-form button[type=submit]");
    await p.waitForFunction(() => !document.querySelector("#build-progress"));
    const review = { button: txt(await p.textContent("#publish")), search: !!(await p.$("#song-search")), head: txt(await p.textContent("#match-headline")) };
    await finishBuild(p);
    return { review, url: await p.getAttribute("#made-url", "href") };
  };

  // D1: the picker. Spotify by default; the app a link comes from is greyed out, and the choice moves off it.
  let p = await sender();
  await p.goto(BASE + "/#/create"); await p.waitForSelector("#send-to");
  const start = await picker(p);
  await p.fill("#link", APPLE);
  const apple = { picker: await picker(p), said: txt(await p.textContent("#link-from")) };
  await p.fill("#link", SPOTIFY_SONGS);
  const spot = { picker: await picker(p), said: txt(await p.textContent("#link-from")) };
  check("D1", start === "spotify* apple youtube" && apple.picker === "spotify* apple- youtube" && apple.said === "A playlist from Apple Music" &&
    spot.picker === "spotify- apple* youtube" && spot.said === "3 songs from Spotify", JSON.stringify({ start, apple, spot }));

  // D1f: a Spotify playlist link is explained (how to copy its songs) and never sent to the server.
  const before = calls.filter((c) => c.fn === "match").length;
  await p.fill("#title", "Mix"); await p.fill("#link", "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M");
  await p.click("#create-form button[type=submit]");
  const err = txt(await p.textContent("#link-error"));
  check("D1f", err.startsWith("Spotify doesn't let apps read a playlist link") && err.includes("select all its songs") &&
    calls.filter((c) => c.fn === "match").length === before, err);

  // D2: Apple Music → Spotify is unchanged: Create playlist, song search, Play in Spotify for the friend.
  const toSpotify = await make(p, APPLE, null, "Still Spotify");
  const sent = calls.filter((c) => c.fn === "match").pop().body;
  const friend = await (await pastWelcome(await stubServer(await browser.newContext()))).newPage();
  friend.on("pageerror", (e) => errors.push(String(e)));
  await friend.goto(toSpotify.url); await friend.waitForSelector("#tracks");
  check("D2", sent.to === "spotify" && toSpotify.review.button === "Create playlist" && toSpotify.review.search && !!(await friend.$("#play-spotify")),
    JSON.stringify({ to: sent.to, review: toSpotify.review }));

  // D3: Spotify songs → Apple Music: Create link, no Spotify search; the friend gets an Apple Music
  // page per song, and the miss says Apple Music, with no Play in Spotify.
  const toApple = await make(p, SPOTIFY_SONGS, "apple", "For my Apple friend");
  await friend.goto(toApple.url); await friend.waitForSelector("#tracks");
  const f3 = await friend.evaluate(() => ({
    play: !!document.getElementById("play-spotify"), hint: (document.getElementById("dest-hint") || {}).textContent || "",
    hrefs: [...document.querySelectorAll("#tracks a.song-link")].map((a) => a.href),
    misses: [...document.querySelectorAll("#tracks .unmatched")].map((li) => li.textContent),
    spotifyLinks: document.querySelectorAll('#tracks a[href*="spotify.com"]').length,
  }));
  check("D3", toApple.review.button === "Create link" && !toApple.review.search && !f3.play && f3.hint.includes("open it in Apple Music") &&
    f3.hrefs.length > 0 && f3.hrefs.every((h) => h.startsWith("https://music.apple.com/")) && f3.spotifyLinks === 0 &&
    f3.misses.every((m) => m.includes("Not found on Apple Music (US)")),
    JSON.stringify({ review: toApple.review, play: f3.play, links: f3.hrefs.length, misses: f3.misses.length }));

  // D4: Apple Music → YouTube Music (ADR 0039): matched songs play their video, the rest are
  // labelled searches, the headline says so, and Play all lists the matched videos in order.
  const toYT = await make(p, APPLE, "youtube", "For my YouTube friend");
  await friend.goto(toYT.url); await friend.waitForSelector("#tracks");
  const f4 = await friend.evaluate(() => {
    const rows = [...document.querySelectorAll("#tracks a.song-link")];
    const watch = rows.filter((a) => a.href.startsWith("https://music.youtube.com/watch?v="));
    const search = rows.filter((a) => a.href.startsWith("https://music.youtube.com/search?q="));
    const all = document.getElementById("play-all");
    return { head: document.getElementById("match-headline").textContent, rows: document.querySelectorAll("#tracks li").length,
      watch: watch.map((a) => new URL(a.href).searchParams.get("v")), search: search.length,
      searchLabelled: search.every((a) => a.querySelector("[data-search]")), watchLabelled: watch.some((a) => a.querySelector("[data-search]")),
      all: all && all.href, allText: all && all.textContent, spotify: !!document.getElementById("play-spotify") };
  });
  const ids = f4.all ? new URL(f4.all).searchParams.get("video_ids").split(",") : [];
  const listName = f4.all ? new URL(f4.all).searchParams.get("title") : null; // the name typed on Create
  check("D4", f4.head === "Matched " + f4.watch.length + " of " + f4.rows + " · the rest open a YouTube Music search" && toYT.review.head === f4.head &&
    f4.watch.length > 0 && f4.watch.length + f4.search === f4.rows && f4.searchLabelled && !f4.watchLabelled &&
    f4.all.startsWith("https://www.youtube.com/watch_videos?video_ids=") && JSON.stringify(ids) === JSON.stringify(f4.watch) &&
    f4.allText.includes("Play all on YouTube") && listName === "For my YouTube friend" && !f4.spotify,
    JSON.stringify({ head: f4.head, watch: f4.watch.length, search: f4.search, ids: ids.length, listName }));

  // D5: Playlists says where each link goes; Spotify links say nothing extra.
  await p.goto(BASE + "/#/playlists"); await p.waitForSelector("#my-links-list");
  const rows = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#my-links-list .link-row")].map((li) =>
    [li.querySelector(".title").textContent, li.querySelector(".small.muted").textContent])));
  check("D5", rows["For my Apple friend"].includes("To Apple Music") && rows["For my YouTube friend"].includes("To YouTube Music") &&
    !rows["Still Spotify"].includes(" To "), JSON.stringify(rows));

  // D6: the sender's page for an Apple Music link: no Play in Spotify; Edit songs can take songs
  // out but has no Spotify search, and saving updates the friend's link.
  const code = new URL(toApple.url).searchParams.get("code") || toApple.url.split("/p/")[1];
  await p.goto(BASE + "/#/links/" + code); await p.waitForSelector("#link-songs #tracks");
  const play6 = !!(await p.$("#play-spotify"));
  const n6 = await p.$$eval("#link-songs #tracks li", (l) => l.length);
  await p.click("#edit-songs"); await p.waitForSelector("#draft-tracks");
  const search6 = !!(await p.$("#song-search"));
  await p.click("#draft-tracks [data-toggle]");
  await p.click("#publish");
  await p.waitForFunction((n) => document.querySelectorAll("#link-songs #tracks li").length === n - 1, n6);
  await friend.goto(toApple.url); await friend.waitForSelector("#tracks");
  const n6f = await friend.$$eval("#tracks li", (l) => l.length);
  const edited = calls.filter((c) => c.fn === "edit").pop().body;
  check("D6", !play6 && !search6 && n6f === n6 - 1 && edited.add.length === 0 && edited.remove.length === 1,
    JSON.stringify({ play6, search6, before: n6, friendAfter: n6f }));

  // D6f: same app at both ends is refused by the server and shown, with nothing made. (The picker
  // stops this on screen; this is a stale page or a hand-made request.)
  await p.goto(BASE + "/#/create"); await p.waitForSelector("#create-form");
  await p.fill("#title", "Loop"); await p.fill("#link", APPLE);
  await p.evaluate(() => { const r = document.querySelector('#send-to input[value="apple"]'); r.disabled = false; r.checked = true; });
  await p.click("#create-form button[type=submit]");
  await p.waitForSelector("#build-error");
  check("D6f", txt(await p.textContent("#build-error")) === "That's already an Apple Music playlist. Pick a different app to send it to." && !(await p.$("#made-url")),
    txt(await p.textContent("#build-error")));

  // D7: Home's box takes YouTube links and pasted Spotify songs, and still refuses a non-US Apple link.
  await p.goto(BASE + "/#/home"); await p.waitForSelector("#hero-form");
  await p.fill("#hero-link", "https://music.apple.com/gb/playlist/x/pl.u-8aAVZ");
  await p.click("#hero-form button[type=submit]");
  const gb = txt(await p.textContent("#hero-error"));
  await p.fill("#hero-link", "https://music.youtube.com/playlist?list=PLabc1234567");
  await p.click("#hero-form button[type=submit]");
  await p.waitForSelector("#create-form");
  const pre = await p.inputValue("#link"), said = txt(await p.textContent("#link-from"));
  check("D7", gb === "Crossfade only handles US Apple Music links." && pre.includes("list=PLabc1234567") && said === "A playlist from YouTube Music" &&
    (await picker(p)) === "spotify* apple youtube-", JSON.stringify({ gb, said }));

  check("D-errors", errors.length === 0, errors.length ? errors.join(" | ") : "no page errors");
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})();
