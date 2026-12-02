// The welcome screen (ADR 0035): once, for a signed-out visitor's first open, never for a
// signed-in sender or a friend opening a link. Google is faked with page.route.
// Run all checks with node tests/e2e/run.js, or: node tests/e2e/welcome.js http://127.0.0.1:8000
const { chromium } = require("playwright");
const { signedIn } = require("./signed-in");
const BASE = process.argv[2] || "http://127.0.0.1:8000";
const results = [];
const check = (id, ok, detail) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + id + " :: " + detail); };
const txt = (s) => (s || "").replace(/\s+/g, " ").trim();
const KEY = "crossfade-welcome-v1";

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const fresh = async (opts) => {
    const p = await (await browser.newContext(opts)).newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    return p;
  };

  // W1: a first open, signed out → the welcome screen: logo, what it is, what you can do, two buttons.
  let p = await fresh();
  await p.goto(BASE + "/#/home"); await p.waitForSelector("#welcome");
  const w1 = await p.evaluate(() => {
    const w = document.getElementById("welcome");
    return { logo: !!w.querySelector("svg.logo-mark"), title: w.querySelector("h1").textContent, items: w.querySelectorAll(".welcome-list li").length,
      signIn: !!w.querySelector("[data-sign-in]"), skip: !!w.querySelector("#welcome-skip"), modal: w.getAttribute("aria-modal"),
      inert: document.querySelector(".shell").inert, focused: document.activeElement && document.activeElement.hasAttribute("data-sign-in") };
  });
  check("W1", w1.logo && w1.title.includes("Apple Music") && w1.title.includes("Spotify") && w1.items === 4 && w1.signIn && w1.skip &&
    w1.modal === "true" && w1.inert && w1.focused, JSON.stringify(w1));

  // W2: Not now → the normal Home underneath, and it doesn't come back on the next open.
  await p.click("#welcome-skip");
  await p.waitForSelector("#welcome", { state: "detached" });
  const home = txt(await p.textContent("#recent"));
  const inertAfter = await p.evaluate(() => document.querySelector(".shell").inert);
  await p.reload(); await p.waitForSelector("#recent .card"); await p.waitForTimeout(300);
  const again = !!(await p.$("#welcome"));
  check("W2", home.startsWith("Nothing added yet") && !inertAfter && !again, `home="${home.slice(0, 20)}", inert after=${inertAfter}, shown again=${again}`);
  await p.context().close();

  // W3: Escape closes it the same as Not now.
  p = await fresh();
  await p.goto(BASE + "/"); await p.waitForSelector("#welcome");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#welcome", { state: "detached" });
  check("W3", !!(await p.evaluate((k) => localStorage.getItem(k), KEY)), "Escape closed it and it's remembered");
  await p.context().close();

  // W4: Sign in with Google from the welcome screen goes to Google, and coming back shows the
  // normal screens, not the welcome screen again.
  p = await fresh();
  let authorize = null;
  await p.route("**/auth/v1/authorize**", (r) => { authorize = new URL(r.request().url()); return r.fulfill({ status: 200, contentType: "text/html", body: "<p>Google</p>" }); });
  await p.goto(BASE + "/"); await p.waitForSelector("#welcome");
  await p.click("#welcome [data-sign-in]");
  await p.waitForURL(/auth\/v1\/authorize/);
  await p.goto(BASE + "/"); await p.waitForSelector("#recent .card"); await p.waitForTimeout(300);
  check("W4", !!authorize && authorize.searchParams.get("provider") === "google" && !(await p.$("#welcome")),
    `went to provider=${authorize && authorize.searchParams.get("provider")}, welcome after coming back=${!!(await p.$("#welcome"))}`);
  await p.context().close();

  // W4f: sign-in fails → the welcome screen closes and Account says why, like any sign-in button.
  p = await fresh();
  await p.goto(BASE + "/?demo=error#/home"); await p.waitForSelector("#welcome");
  await p.click("#welcome [data-sign-in]");
  await p.waitForSelector("#account-error"); await p.waitForSelector("#welcome", { state: "detached" });
  const fail = txt(await p.textContent("#account-error"));
  check("W4f", fail.startsWith("Couldn't sign in with Google") && new URL(p.url()).hash === "#/account", `"${fail.slice(0, 40)}" at ${new URL(p.url()).hash}`);
  await p.context().close();

  // W5: a signed-in sender never sees it, even on a browser that never showed it.
  p = await (await signedIn(await browser.newContext())).newPage();
  await p.goto(BASE + "/#/home"); await p.waitForSelector("#recent .card"); await p.waitForTimeout(300);
  check("W5", !(await p.$("#welcome")), "signed in, no welcome screen");
  await p.context().close();

  // W6 (ADR 0006): a friend opening a link, or a profile, never sees it.
  p = await fresh();
  await p.goto(BASE + "/p.html?code=sample"); await p.waitForSelector("#tracks");
  const onFriend = !!(await p.$("#welcome"));
  await p.goto(BASE + "/u/nobody"); await p.waitForTimeout(800);
  const onProfile = !!(await p.$("#welcome"));
  check("W6", !onFriend && !onProfile, `friend page=${onFriend}, profile page=${onProfile}`);
  await p.context().close();

  // W7: with reduced motion nothing animates.
  p = await fresh({ reducedMotion: "reduce" });
  await p.goto(BASE + "/"); await p.waitForSelector("#welcome");
  const anims = await p.evaluate(() => document.getElementById("welcome").getAnimations({ subtree: true }).length);
  check("W7", anims === 0, `animations running=${anims}`);
  await p.context().close();

  // W7f: a browser that won't store "seen" skips it, rather than showing it on every open.
  const blocked = await browser.newContext();
  await blocked.addInitScript((k) => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) { if (key === k) throw new Error("blocked"); return get.call(this, key); };
  }, KEY);
  p = await blocked.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(BASE + "/#/home"); await p.waitForSelector("#recent .card"); await p.waitForTimeout(300);
  check("W7f", !(await p.$("#welcome")) && errors.length === 0, `shown=${!!(await p.$("#welcome"))}, page errors=${errors.length}`);
  await blocked.close();

  // W8: ?demo=welcome shows it on demand, even after it was seen.
  p = await fresh();
  await p.addInitScript((k) => localStorage.setItem(k, "seen"), KEY);
  await p.goto(BASE + "/?demo=welcome#/home"); await p.waitForSelector("#welcome");
  check("W8", errors.length === 0, `shown on demand, page errors=${errors.length}`);

  await browser.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
