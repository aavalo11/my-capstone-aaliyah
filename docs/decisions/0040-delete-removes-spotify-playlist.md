# 0040 · Deleting a link also removes its Spotify playlist

**Date.** 2026-12-02
**Status.** Decided. Changes ADR 0031's delete. Evidence: NONE (closes a known gap in R5).

**Context.** Delete marked the link removed in the database (`delete_link`, called from the
browser), so the friend's page said "removed", but the Spotify playlist stayed on Crossfade's
account and its `open.spotify.com` link kept playing. The browser can't reach Spotify (only the
server holds Crossfade's token), so the delete has to move to the server.

**Decision.** A new Edge Function, `delete-link`, checks the link is the sender's, marks it
removed **first**, then unfollows its Spotify playlist (Spotify's only delete, as R1's cleanup
already does). If Spotify fails, the link stays removed and the sender is told the playlist may
still be on Spotify; the playlist id goes to the logs to remove by hand. Apple Music and YouTube
Music links (ADR 0038) have no playlist, so only the database changes. `delete_link` stays in
the database, unused by the app.

**Rejected.** Spotify first: if the database then failed, the friend's page would still list
songs and a Play button to a playlist that's gone. Emptying the playlist instead of unfollowing
it (it would still sit on Crossfade's account, and a friend who saved it would see it empty).
