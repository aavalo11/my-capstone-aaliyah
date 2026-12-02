// Made by me, Rename and Delete through Crossfade's database (ADR 0031), against the FAKE
// server (server-stub.js). Run all checks with node tests/e2e/run.js, or:
//   node tests/e2e/my-links.js http://127.0.0.1:8000
const { chromium } = require("playwright");
const { signedIn, pastWelcome } = require("./signed-in");
const { stubServer, finishBuild, settled, calls, deleteFails } = require("./server-stub");
const BASE = process.argv[2] || "http://127.0.0.1:8000";
const APPLE = "https://music.apple.com/us/playlist/70-degrees-out/pl.u-LdbqEzvu2jzpe8D";
const results = [];
const check = (id, ok, detail) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + id + " :: " + detail); };
const txt = (s) => (s || "").replace(/\s+/g, " ").trim();
const loaded = (page) => page.waitForFunction(() => !/Loading…/.test(document.getElementById("view").innerText));

async function make(page, title) {
  await page.goto(BASE + "/#/create");
  await page.fill("#title", title); await page.fill("#link", APPLE);
  await page.click("#create-form button[type=submit]");
  await finishBuild(page);
  return (await page.textContent("#made-url")).match(/code=(\w+)/)[1];
}
async function myLinks(page) {
  await page.goto("about:blank"); await page.goto(BASE + "/#/playlists/made");
  await page.waitForFunction(() => { const b = document.getElementById("my-links"); return b && !/Loading…/.test(b.innerText); });
  return page.$$eval(".link-row", (rows) => rows.map((r) => ({ code: r.getAttribute("data-code"), text: r.innerText })));
}
async function friendSees(browser, code) {
  const f = await (await stubServer(await pastWelcome(await browser.newContext()))).newPage();
  await f.goto(BASE + "/p.html?code=" + code); await loaded(f);
  const t = txt(await f.textContent("#view"));
  await f.context().close();
  return t;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await signedIn(await browser.newContext());
  const laptop = await ctx.newPage();
  const errors = [];
  // Only Crossfade's own pages count. about:blank (between steps) can't use localStorage, and the
  // test's sign-in snippet trips on that; that's the test's setup, not the app.
  laptop.on("pageerror", (e) => { if (laptop.url().startsWith(BASE)) errors.push(String(e)); });

  // M1: a link made on one device is under Made by me on another device of the same account.
  const code = await make(laptop, "beach day");
  const token = await laptop.evaluate(() => JSON.parse(localStorage.getItem("crossfade-session-v1")).access_token);
  const phoneCtx = await stubServer(await pastWelcome(await browser.newContext())); // same account, no copy in this browser
  await phoneCtx.addInitScript((t) => location.protocol.startsWith("http") && localStorage.setItem("crossfade-session-v1", JSON.stringify({
    access_token: t, refresh_token: "r", expires_at: Date.now() + 3600e3,
    user: { id: "test-user", email: "sender@example.com", name: "Test Sender", avatar_url: "" } })), token);
  const phone = await phoneCtx.newPage();
  const onPhone = await myLinks(phone);
  await phone.click(`.link-row[data-code="${code}"] a.title`); await phone.waitForSelector("#tracks");
  const phonePage = txt(await phone.textContent("#view"));
  check("M1", onPhone.some((r) => r.code === code && r.text.includes("beach day")) && phonePage.includes("beach day") && phonePage.includes("Matched"),
    `phone lists it=${onPhone.some((r) => r.code === code)}, phone opens its songs=${phonePage.includes("Matched")}`);

  // M2: rename on the laptop → the friend's phone shows the new name, same code.
  await myLinks(laptop);
  await laptop.click(`.link-row[data-code="${code}"] [data-rename]`);
  await laptop.fill(`#rename-${code}`, "beach day (fixed)");
  await laptop.click(`.link-row[data-code="${code}"] button[type=submit]`);
  await settled(laptop);
  const afterRename = await friendSees(browser, code);
  check("M2", afterRename.startsWith("beach day (fixed)"), `friend sees "${afterRename.slice(0, 40)}"`);

  // M3 (negative): the database refusing Delete keeps the link, says so, and the friend still has it.
  await myLinks(laptop);
  await laptop.route("**/functions/v1/delete-link", (r) => r.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await laptop.click(`.link-row[data-code="${code}"] [data-delete]`);
  await laptop.click(`.link-row[data-code="${code}"] [data-confirm-delete]`);
  await settled(laptop);
  const failMsg = txt(await laptop.textContent(`.link-row[data-code="${code}"]`));
  const stillThere = await friendSees(browser, code);
  check("M3", failMsg.includes("Couldn't reach Crossfade. Nothing changed. Try again.") && stillThere.startsWith("beach day (fixed)"),
    `row says "${failMsg.slice(failMsg.indexOf("Couldn"), failMsg.indexOf("Couldn") + 50)}", friend still sees it=${stillThere.startsWith("beach day")}`);
  await laptop.unroute("**/functions/v1/delete-link");

  // M4: Delete → gone from Made by me on both devices, and the friend's phone says it was removed.
  await myLinks(laptop);
  await laptop.click(`.link-row[data-code="${code}"] [data-delete]`);
  await laptop.click(`.link-row[data-code="${code}"] [data-confirm-delete]`);
  await settled(laptop);
  const laptopRows = await myLinks(laptop), phoneRows = await myLinks(phone);
  const removed = await friendSees(browser, code);
  // ADR 0040: through delete-link on the server, which also removes the Spotify playlist.
  const viaServer = calls.some((c) => c.fn === "delete" && c.body.code === code);
  check("M4", viaServer && !laptopRows.some((r) => r.code === code) && !phoneRows.some((r) => r.code === code) && removed.startsWith("This link was removed by whoever sent it."),
    `laptop lists it=${laptopRows.some((r) => r.code === code)}, phone lists it=${phoneRows.some((r) => r.code === code)}, friend="${removed.slice(0, 42)}"`);

  // M9f (negative, ADR 0040): Spotify won't remove the playlist → the link is still deleted for the
  // friend, and the sender is told the Spotify copy is left behind instead of a silent success.
  const code9 = await make(laptop, "spotify says no");
  await myLinks(laptop);
  deleteFails.spotify = true;
  await laptop.click(`.link-row[data-code="${code9}"] [data-delete]`);
  await laptop.click(`.link-row[data-code="${code9}"] [data-confirm-delete]`);
  await laptop.waitForSelector("#my-links .notice");
  deleteFails.spotify = false;
  const note9 = txt(await laptop.textContent("#my-links .notice"));
  const gone9 = !(await laptop.$(`.link-row[data-code="${code9}"]`));
  const friend9 = await friendSees(browser, code9);
  check("M9f", note9.startsWith("Deleted. Your friend sees it was removed. Spotify didn't remove the playlist itself yet") && gone9 &&
    friend9.startsWith("This link was removed by whoever sent it."), `notice="${note9.slice(0, 60)}", row gone=${gone9}`);

  // M7 (ADR 0032): edit a sent link — remove the first song, add one — and the friend's phone
  // shows the new list under the same link. Cancel first, to show it changes nothing.
  const code2 = await make(laptop, "road trip");
  const friendBefore = await friendSees(browser, code2);
  await laptop.goto(BASE + "/#/links/" + code2); await laptop.waitForSelector("#edit-songs");
  await laptop.click("#edit-songs"); await laptop.waitForSelector("#draft-tracks");
  const saveOffAtStart = await laptop.$eval("#publish", (b) => b.disabled);
  await laptop.click("#edit-cancel"); await laptop.waitForSelector("#edit-songs");
  const afterCancel = await friendSees(browser, code2);
  await laptop.click("#edit-songs"); await laptop.waitForSelector("#draft-tracks");
  await laptop.click("#draft-tracks li:nth-child(1) [data-toggle]");
  await laptop.fill("#song-q", "test"); await laptop.click("#song-search button[type=submit]");
  await laptop.waitForSelector("#song-results li"); await laptop.click("#song-results li:nth-child(1) [data-add]");
  await laptop.click("#publish"); await laptop.waitForSelector("#edit-songs"); // back on the link page
  const mine = txt(await laptop.textContent("#tracks"));
  const after = await friendSees(browser, code2);
  check("M7", saveOffAtStart && afterCancel === friendBefore && friendBefore.includes("Babydoll") && !after.includes("Babydoll") &&
    after.includes("Test Song One") && after.includes("Added by") && mine.includes("Test Song One") && !mine.includes("Babydoll"),
    `Save off until a change=${saveOffAtStart}, cancel changed nothing=${afterCancel === friendBefore}, friend lost Babydoll=${!after.includes("Babydoll")}, friend has added song=${after.includes("Test Song One")}`);

  // M8 (negative): the server refusing an edit keeps the edit on screen with its message; the friend sees no change.
  await laptop.click("#edit-songs"); await laptop.waitForSelector("#draft-tracks");
  await laptop.click("#draft-tracks li:nth-child(2) [data-toggle]");
  await laptop.route("**/functions/v1/edit-link", (r) => r.fulfill({ status: 502, contentType: "application/json",
    body: JSON.stringify({ error: "Something failed on Spotify's side. Nothing was sent. Try again." }) }));
  const beforeFail = await friendSees(browser, code2);
  await laptop.click("#publish");
  await laptop.waitForFunction(() => document.getElementById("draft-error").textContent);
  const err8 = await laptop.textContent("#draft-error");
  const kept8 = await laptop.$eval("#draft-tracks li:nth-child(2)", (li) => li.classList.contains("left-out"));
  check("M8", err8 === "Something failed on Spotify's side. Nothing was sent. Try again." && kept8 && (await friendSees(browser, code2)) === beforeFail,
    `error="${err8}", edit kept=${kept8}`);
  await laptop.unroute("**/functions/v1/edit-link");

  // M5 (negative): Made by me can't reach the database → error state with Try again, nothing deleted.
  await laptop.route("**/rest/v1/rpc/my_links", (r) => r.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await laptop.goto("about:blank"); await laptop.goto(BASE + "/#/playlists/made");
  await laptop.waitForSelector("#links-retry");
  const m5 = txt(await laptop.textContent("#my-links"));
  check("M5", m5.startsWith("Couldn't read your links") && m5.includes("Crossfade couldn't load your links. Nothing was deleted.") && m5.includes("Try again"),
    `"${txt(await laptop.textContent("#my-links")).slice(0, 70)}"`);
  await laptop.unroute("**/rest/v1/rpc/my_links");

  // M6: a link from before links were saved online stays listed, marked as on this device only.
  await laptop.evaluate(() => {
    const k = window.CrossfadeLinks.KEY, rows = JSON.parse(localStorage.getItem(k) || "[]");
    rows.push({ code: "OldLocal01", title: "old one", apple_url: "https://music.apple.com/us/playlist/x/pl.u-1",
      created_at: "2026-11-01T12:00:00.000Z", updated_at: "2026-11-01T12:00:00.000Z" });
    localStorage.setItem(k, JSON.stringify(rows));
  });
  const withOld = await myLinks(laptop);
  const old = withOld.find((r) => r.code === "OldLocal01");
  check("M6", !!old && old.text.includes("On this device only"), `old link listed=${!!old}, label="${old ? txt(old.text).slice(0, 60) : ""}"`);

  if (errors.length) check("no page errors", false, errors.join(" | "));
  await browser.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
