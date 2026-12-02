# 0035 · A welcome screen, once, before sign-in

**Date.** 2026-12-02
**Status.** Decided. Evidence: NONE (asked for by the user, not by an interview).

**Context.** The user wants the app to open on a welcome screen: the Crossfade logo fades in,
it says what the app is and what you can do, then you sign in and reach the normal screens.
Against it: the sender has about 5 seconds before she sends a screenshot instead (CLAUDE.md),
and a friend opening a link must never be asked to sign in (ADR 0006).

**Decision.** The welcome screen shows on `index.html` only, **the first time** a signed-out
visitor opens it on that browser. It has **Sign in with Google** and **Not now**; either one
(or Escape) means it never shows again there. Signed-in senders never see it, friend pages
(`/p/…`) and profiles (`/u/…`) never show it, and if the browser won't store that it was
seen, it's skipped rather than shown every time. With reduced motion, nothing animates.
`?demo=welcome` shows it on demand. The logo is a new mark: two overlapping circles that
slide together, the "crossfade".

**Rejected.** Making sign-in required before any screen (signed-out Home and the chart feed
work today, ADR 0021). Showing it on every visit (it would cost the sender's 5 seconds).
