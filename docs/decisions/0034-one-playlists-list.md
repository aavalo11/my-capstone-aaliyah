# 0034 · Playlists is one list

**Date.** 2026-12-02
**Status.** Decided. Replaces the two sub-tabs of ADR 0018 (Made by me, Sent to me); S17's
"friends' links this browser opened" is kept, inside the one list.

**Context.** The user: the two tabs "doesn't have a difference between the two, keep it as
one". Both lists held the same kind of row (cover, name, owner), and a friend's link only
showed under Sent to me after it was opened here, so the split looked arbitrary.

**Decision.** `#/playlists` shows one list, newest first: links you made (Rename, Delete, as
before) and friends' links you opened, which carry a "Sent to you" label (plus "from @name"
when the sender has a username) and no Rename or Delete. `#/playlists/made` and
`#/playlists/received` still open it, so old links work. Signed out, the list shows the
friends' links opened in this browser, under a sign-in card for your own.

**Rejected.** Dropping the friends' links entirely (S17 is built; keep sections, show empty
state). Keeping the tabs and renaming them (the user asked for one list).
