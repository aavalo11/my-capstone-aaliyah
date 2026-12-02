# 0037 · A friend's profile shows their playlists, to friends only

**Date.** 2026-12-02
**Status.** Decided. Extends ADR 0036 (Friends). Evidence: NONE (founder request).

**Context.** The founder: "when adding a friend, are we able to see the playlists or songs
they have on there and look through their profile, add how long you've been friends for."
The public profile (`/u/<username>`, ADR 0020) is for anyone, signed in or not, and a
sender's links were never listed anywhere but their own Playlists.

**Decision.** Tapping a person on Friends opens their profile inside the app
(`#/friends/<username>`): name, username, bio, and, **only if you're friends**, how long
("Friends since Dec 2, 2026 · 3 days") and the playlists they made, newest first. Tapping one
opens its songs on the friend page. Anyone else sees the profile and Add friend, with "Their
playlists show once you're friends." A new function `friend_profile` decides this on the
server, so a non-friend's browser never receives the list. Opening a friend's playlist from
their profile doesn't file it under "Sent to you", because they didn't send it. The public
`/u/` page is unchanged.

**Rejected.** Listing playlists on the public `/u/` page (links are unlisted by design;
anyone with a username would expose every link they made). Showing listening history (no
access to anyone's library, ADR 0006).
