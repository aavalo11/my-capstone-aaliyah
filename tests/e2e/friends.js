// Friends (ADR 0036, S13): find people by username, ask, accept, send a friend a link, remove.
// Two signed-in browsers (Aaliyah's and Charles's) against the FAKE server (server-stub.js),
// which mirrors supabase/migrations/20261202_friends.sql.
// Run all checks with node tests/e2e/run.js, or: node tests/e2e/friends.js http://127.0.0.1:8000
const { chromium } = require("playwright");
const { signedIn, pastWelcome } = require("./signed-in");
const { finishBuild, setPerson, links } = require("./server-stub");
const BASE = process.argv[2] || "http://127.0.0.1:8000";
const URL1 = "https://music.apple.com/us/playlist/70-degrees-out/pl.u-LdbqEzvu2jzpe8D";
const results = [];
const check = (id, ok, detail) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + id + " :: " + detail); };
const txt = (s) => (s || "").replace(/\s+/g, " ").trim();

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const account = async (username, name) => {
    const ctx = await signedIn(await browser.newContext());
    if (username) setPerson(ctx.crossfadeToken, username, name);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    return p;
  };
  const friendsPage = async (p) => {
    await p.goto(BASE + "/#/friends"); await p.reload(); // same address twice doesn't redraw by itself
    await p.waitForFunction(() => !/Loading…/.test(document.getElementById("view").innerText));
  };
  const msg = async (p) => { await p.waitForFunction(() => (document.getElementById("friends-msg") || {}).textContent); return txt(await p.textContent("#friends-msg")); };

  // F1: signed out, Friends asks you to sign in (and says a texted link still opens for anyone).
  const out = await (await pastWelcome(await browser.newContext())).newPage();
  await out.goto(BASE + "/#/friends"); await out.waitForSelector("#friends-signin");
  const f1 = txt(await out.textContent("#friends-signin"));
  check("F1", f1.startsWith("Sign in to find friends") && !!(await out.$("#friends-signin [data-sign-in]")), `"${f1.slice(0, 60)}"`);
  await out.context().close();

  // F2: signed in without a username → pick one first; nothing to search with yet.
  const nobody = await account(null);
  await friendsPage(nobody);
  const f2 = txt(await nobody.textContent("#view"));
  const toAccount = await nobody.getAttribute("#friends-username a", "href");
  check("F2", f2.includes("Pick a username first") && toAccount === "#/account" && !(await nobody.$("#people-q")), `"${f2.slice(0, 50)}", button → ${toAccount}`);
  await nobody.context().close();

  const a = await account("aaliyah", "Aaliyah A");
  const c = await account("charles_f", "Charles");

  // Aaliyah makes a link to send later.
  await a.goto(BASE + "/#/create"); await a.fill("#title", "road trip"); await a.fill("#link", URL1);
  await a.click("#create-form button[type=submit]"); await finishBuild(a);
  const code = (await a.textContent("#made-url")).match(/code=(\w+)/)[1];

  // F3e: no friends yet → the empty state names your username, and Send to a friend says to find some.
  await friendsPage(a);
  const empty = txt(await a.textContent("#friends-empty"));
  await a.goto(BASE + "/#/links/" + code); await a.waitForSelector("#send-friends");
  await a.click("#send-friends"); await a.waitForSelector("#send-none");
  const none = txt(await a.textContent("#send-none"));
  check("F3e", empty.startsWith("No friends yet") && empty.includes("@aaliyah") && none.startsWith("No friends yet") &&
    (await a.getAttribute("#send-none a", "href")) === "#/friends", `friends="${empty.slice(0, 60)}", send="${none.slice(0, 30)}"`);

  // F3: search by part of a username: one letter is too few, a miss says why, a hit has Add friend.
  await friendsPage(a);
  await a.fill("#people-q", "c"); await a.click("#people-search button[type=submit]");
  const tooShort = txt(await a.textContent("#people-results"));
  await a.fill("#people-q", "zzz"); await a.click("#people-search button[type=submit]"); await a.waitForSelector("#people-none");
  const miss = txt(await a.textContent("#people-none"));
  await a.fill("#people-q", "char"); await a.click("#people-search button[type=submit]"); await a.waitForSelector("#people-list");
  const hit = await a.$$eval("#people-list .person-row", (r) => r.map((x) => ({ who: x.dataset.username, text: x.innerText })));
  check("F3", tooShort.startsWith("Type at least 2") && miss.startsWith("No one found") && hit.length === 1 && hit[0].who === "charles_f" &&
    hit[0].text.includes("Add friend") && !hit[0].text.includes("@example"), `short="${tooShort.slice(0, 20)}", miss="${miss.slice(0, 15)}", hit=${JSON.stringify(hit)}`);

  // F4: Add friend → "Requested" for Aaliyah, a request for Charles.
  await a.click('#people-list [data-username="charles_f"] [data-act="add"]');
  const sent = await msg(a);
  await a.waitForSelector('#people-list [data-state="requested"]');
  const outgoing = await a.$$eval("#friend-outgoing .person-row", (r) => r.map((x) => x.dataset.username));
  await friendsPage(c);
  const incoming = await c.$$eval("#friend-requests .person-row", (r) => r.map((x) => x.dataset.username));
  check("F4", sent.startsWith("Friend request sent to @charles_f") && JSON.stringify(outgoing) === '["charles_f"]' && JSON.stringify(incoming) === '["aaliyah"]',
    `said="${sent}", Aaliyah's sent=${JSON.stringify(outgoing)}, Charles's requests=${JSON.stringify(incoming)}`);

  // F5: Charles accepts → friends on both sides.
  await c.click('#friend-requests [data-username="aaliyah"] [data-act="accept"]');
  const accepted = await msg(c);
  const cFriends = await c.$$eval("#friend-list .person-row", (r) => r.map((x) => x.dataset.username));
  await friendsPage(a);
  const aFriends = await a.$$eval("#friend-list .person-row", (r) => r.map((x) => x.dataset.username));
  check("F5", accepted.includes("friends now") && JSON.stringify(cFriends) === '["aaliyah"]' && JSON.stringify(aFriends) === '["charles_f"]' && !(await a.$("#friend-outgoing")),
    `said="${accepted}", Charles sees ${JSON.stringify(cFriends)}, Aaliyah sees ${JSON.stringify(aFriends)}`);

  // F6: Aaliyah sends the link to Charles → it's in his Playlists as "Sent to you by @aaliyah", and opens his friend page.
  await a.goto(BASE + "/#/links/" + code); await a.waitForSelector("#send-friends");
  await a.click("#send-friends"); await a.waitForSelector("#send-form");
  const before = await a.$eval("#send-go", (b) => b.disabled);
  await a.check('#send-form input[value="charles_f"]');
  await a.click("#send-go"); await a.waitForSelector("#send-done");
  const done = txt(await a.textContent("#send-done"));
  await c.goto(BASE + "/#/playlists"); await c.waitForSelector("#my-links .received-row");
  const row = txt(await c.textContent(`#my-links .received-row[data-code="${code}"]`));
  const href = await c.getAttribute(`#my-links .received-row[data-code="${code}"] a.title`, "href");
  check("F6", before && done.startsWith("Sent to 1 friend") && row.includes("road trip") && row.includes("Sent to you by @aaliyah") && href.includes(code),
    `Send disabled until picked=${before}, said="${done}", Charles's row="${row}", opens ${href}`);

  // F6f: a link its sender deleted drops out of the friend's list.
  links.get(code).deleted = true;
  await c.reload(); await c.waitForSelector("#my-links .card");
  check("F6f", !(await c.$(`#my-links [data-code="${code}"]`)), "deleted link gone from Charles's Playlists");
  links.get(code).deleted = false;

  // F9 (ADR 0037): Charles's profile, seen by his friend Aaliyah: how long, his playlists, and
  // tapping one opens its songs without filing it under "Sent to you".
  setPerson(c.context().crossfadeToken, "charles_f", "Charles", "makes calendars");
  await c.goto(BASE + "/#/create"); await c.fill("#title", "gym mix"); await c.fill("#link", URL1);
  await c.click("#create-form button[type=submit]"); await finishBuild(c);
  const cCode = (await c.textContent("#made-url")).match(/code=(\w+)/)[1];
  await friendsPage(a);
  const listLine = txt(await a.textContent('#friend-list [data-username="charles_f"]'));
  await a.click('#friend-list [data-username="charles_f"] a.title');
  await a.waitForSelector("#friend-playlists");
  const head = txt(await a.textContent(".friend-head"));
  const pls = await a.$$eval("#friend-playlists .friend-pl", (r) => r.map((x) => x.dataset.code));
  const navOn = await a.$$eval('.nav [aria-current="page"]', (x) => x.map((e) => e.textContent.trim()));
  await a.click(`#friend-playlists [data-code="${cCode}"] a.title`); await a.waitForSelector("#tracks");
  const opened = a.url();
  await a.goto(BASE + "/#/playlists"); await a.reload(); await a.waitForSelector("#my-links .card");
  const filed = !!(await a.$(`#my-links .received-row[data-code="${cCode}"]`));
  check("F9", listLine.includes("Friends since today") && head.includes("Friends since") && head.includes("makes calendars") &&
    JSON.stringify(pls) === JSON.stringify([cCode]) && JSON.stringify(navOn) === '["☺Friends"]' && opened.includes("from=profile") && !filed,
    `list="${listLine}", head="${head}", playlists=${JSON.stringify(pls)}, nav=${JSON.stringify(navOn)}, opened ${opened.split("/").pop()}, filed as Sent to you=${filed}`);

  // F9b: someone who isn't his friend sees his profile and Add friend, never his playlists.
  const stranger = await account("casey", "Casey");
  await stranger.goto(BASE + "/#/friends/charles_f"); await stranger.waitForSelector("#friend-locked");
  const locked = txt(await stranger.textContent("#friend-locked"));
  const leaked = await stranger.$("#friend-playlists");
  await stranger.click('.friend-head [data-act="add"]'); await stranger.waitForSelector('.friend-head [data-state="requested"]');
  const after = txt(await stranger.textContent("#friend-locked"));
  check("F9b", locked.startsWith("Their playlists show once you're friends") && !leaked && after.includes("You've asked"),
    `locked="${locked.slice(0, 45)}", playlists shown=${!!leaked}, after Add="${after.slice(0, 60)}"`);

  // F9f: an unknown username, and a profile that won't load, each say so.
  await stranger.goto(BASE + "/#/friends/nobody_here"); await stranger.waitForSelector("#friend-missing");
  const missing = txt(await stranger.textContent("#friend-missing"));
  await stranger.goto(BASE + "/?demo=error#/friends/charles_f"); await stranger.waitForSelector("#friend-profile-error");
  const loadFail = txt(await stranger.textContent("#friend-profile-error"));
  check("F9f", missing.startsWith("No one has that username") && loadFail.startsWith("Couldn't load this profile") && !!(await stranger.$("#profile-retry")),
    `missing="${missing.slice(0, 30)}", error="${loadFail.slice(0, 30)}"`);
  await stranger.context().close();

  // F7: Remove asks first; Cancel keeps the friend; Remove takes it off both sides.
  await friendsPage(c);
  await c.click('#friend-list [data-username="aaliyah"] [data-act="remove"]');
  await c.click('#friend-list [data-username="aaliyah"] [data-act="cancel-remove"]');
  const kept = await c.$$eval("#friend-list .person-row", (r) => r.length);
  await c.click('#friend-list [data-username="aaliyah"] [data-act="remove"]');
  await c.click('#friend-list [data-username="aaliyah"] [data-act="confirm-remove"]');
  const removed = await msg(c);
  await friendsPage(a);
  check("F7", kept === 1 && removed.includes("isn't your friend anymore") && !!(await a.$("#friends-empty")), `kept after Cancel=${kept}, said="${removed}"`);

  // F7f: an action the server refuses says so and keeps the list; loading failure has Try again.
  await a.route("**/rest/v1/rpc/add_friend", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
  await a.fill("#people-q", "charles"); await a.click("#people-search button[type=submit]"); await a.waitForSelector("#people-list");
  await a.click('#people-list [data-act="add"]');
  const refused = await msg(a);
  const still = await a.$('#people-list [data-act="add"]:not([disabled])');
  await a.goto(BASE + "/?demo=error#/friends"); await a.waitForSelector("#friends-retry");
  const loadErr = txt(await a.textContent("#friends-error"));
  check("F7f", refused.startsWith("Couldn't reach Crossfade. Nothing changed") && !!still && loadErr.startsWith("Couldn't load your friends"),
    `said="${refused}", Add friend tappable again=${!!still}, load error="${loadErr.slice(0, 30)}"`);

  check("F8", errors.length === 0, `page errors=${JSON.stringify(errors)}`);
  await browser.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
