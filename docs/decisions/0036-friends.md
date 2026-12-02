# 0036 · Friends: find people by username, add them, send them a link

**Date.** 2026-12-02
**Status.** Decided. Builds S13 from the holding pen. Evidence: NONE (founder request).

**Context.** Friends was empty for everyone (ADR 0022). The founder: "I can't send a link
for my friends, it doesn't show us as actual friends, I want to look up people who have
used the app." Senders already have accounts (Google, ADR 0019) and public usernames
(ADR 0020).

**Decision.**
- **Findable means having a username.** Search matches usernames and display names (2+
  characters, 10 results). Email addresses are never searched or shown.
- **A friend request needs a yes.** Add friend → the other person sees a request → Accept
  or Decline. If they had already asked you, adding them makes you friends at once. Either
  side can remove the friendship.
- **Send to a friend** from your own link's page. It appears in their Playlists, on any
  device, as "Sent to you by @you". A deleted link drops out of their list.
- Tables `friendships` and `link_shares` have no table grants; everything goes through
  security-definer functions, as links do (ADR 0031).
- **Friends still never need an account to open a link** (ADR 0006): sending in the app is
  an extra, next to the Share button, not a replacement for it.

**Rejected.** Searching by email (privacy). Following without a yes (sending playlists to
strangers). Contacts import (more permissions, no evidence).
