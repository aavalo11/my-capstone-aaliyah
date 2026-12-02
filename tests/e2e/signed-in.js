// A signed-in sender for browser checks that aren't about signing in (ADR 0019).
// The app trusts a stored session until it expires; the server checks the token for real, so
// every signed-in check also gets the FAKE server (server-stub.js).
const USER = { id: "test-user", email: "sender@example.com", name: "Test Sender", avatar_url: "" };

const { stubServer } = require("./server-stub");

// Each browser context gets its own session token, so the FAKE server (which scopes my_links by
// token, as the real one does by account) treats a fresh context as a fresh sender.
let contexts = 0;

async function signedIn(ctx) {
  await stubServer(ctx);
  const token = "test-token-" + (++contexts);
  await ctx.addInitScript(([user, token]) => {
    if (!localStorage.getItem("crossfade-session-v1")) {
      localStorage.setItem("crossfade-session-v1", JSON.stringify({
        access_token: token, refresh_token: "test-refresh", expires_at: Date.now() + 3600e3, user,
      }));
    }
  }, [USER, token]);
  ctx.crossfadeToken = token; // friends.js gives this account a username with setPerson()
  return ctx;
}

// A signed-out visitor who has already seen the welcome screen (ADR 0035), for checks about
// other screens. welcome.js checks the welcome screen itself, from a truly fresh browser.
async function pastWelcome(ctx) {
  await ctx.addInitScript(() => { try { localStorage.setItem("crossfade-welcome-v1", "seen"); } catch (e) { /* about:blank */ } });
  return ctx;
}

module.exports = { signedIn, pastWelcome, USER };
