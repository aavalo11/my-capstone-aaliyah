# 0032 · The sender can edit a playlist after its link is sent

**Date.** 2026-11-29
**Status.** Decided. Builds backlog S19. Changes PRD R4 ("v1 never edits … after its link has
been issued"). Evidence: NONE for the sender's side (S19). W02's Q4 asks for editing from the
*recipient's* side, which this doesn't do.

**Context.** ADR 0029 lets the sender edit before the playlist exists. A friend testing the app
expected to fix a playlist after sending it too. Spotify's `PUT /playlists/{id}/items` replaces a
playlist's whole song list in one call (checked against the real API on 2026-11-29; the old
`/tracks` path now returns 403).

**Decision.** A fourth Edge Function, `edit-link {code, remove: [positions], add: [track ids]}`,
signed in and owner-only. It checks each added song with Spotify, replaces the playlist's songs
in one call (kept rows in order, then added ones), then swaps the link's rows in one database
transaction (`replace_link_tracks`). The link code never changes, so a link already texted shows
the new list. If the database step fails, the playlist is put back as it was.

**Why not the alternative.** Removing and adding item by item means positional deletes that
break on duplicates, and a half-applied edit if a call fails midway. **Cost:** an edit rewrites
the whole playlist, so Spotify's "date added" resets for every song.

**What would change my mind.** W03 or later senders never edit after sending. Then the button goes.
