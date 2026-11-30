# 0031 · Your links come from the database, on every device

**Date.** 2026-11-19
**Status.** Decided. Supersedes ADR 0010's "links live in this browser" for links saved online.

**Context.** After ADR 0029 a published link was saved online, but Made by me, Home, Rename and
Delete still used this browser's copy. A link didn't show on the sender's other devices, a rename
never reached the friend, and Delete said "Anyone you sent it to will see it was removed" while the
online link kept working.

**Decision.** Made by me, Home and the link page read `my_links` (plus `get_link` for songs on
another device). Rename and Delete call `rename_link` / `delete_link` first, then update this
browser's copy so other tabs redraw. The friend's page always asks the database for a link saved
online. Links from before ADR 0029 stay in this browser, labelled "On this device only".

**Why not the alternative.** Syncing the browser copy up to the server would keep two sources
that can disagree. **Cost:** these screens need the network, so each has a loading and an error
state, and Delete still leaves the Spotify playlist on Crossfade's account (to remove by hand).

**What would change my mind.** Senders mostly use Crossfade offline. Then the browser copy becomes
a proper offline cache.
