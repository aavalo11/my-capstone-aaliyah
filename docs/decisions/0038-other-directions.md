# 0038 · Any direction between Apple Music, Spotify and YouTube Music, without a paid API

**Date.** 2026-12-02
**Status.** Decided. Evidence: NONE (founder request). W01 declined the cross-service premise;
W02 supports the job (retyping a friend's playlist) without saying which apps, so the new
directions sit in the holding pen (S22). *Corrected 2026-12-02: this first said W02 supported
Apple → Spotify only, an over-read of `interview-02.md`.*

**Context.** The founder: "how come i can send the apple music and it opens on spotify but not
vice versa", then "on the main app i want the user to be able to choose what playlist they have
and where they want to convert it to", choosing pasted Spotify songs and a YouTube Music button
per song. Checked 2026-12-02: Spotify's 2026 rules refuse reading another user's playlist (401
with the app token, 403 with Crossfade's user token). Apple's iTunes Search is free and keyless
(30 searches in 5.1 s, none refused). The YouTube Data API reads a playlist for 1 unit per 50
songs, but a search costs 100 of 10,000 units a day.

**Decision.** Create gets a **Send to** picker (Spotify, Apple Music, YouTube Music; the app it
came from is greyed out). Sources: an Apple Music link (unchanged), a public or unlisted YouTube
playlist link (`YOUTUBE_API_KEY`), or **songs copied from Spotify** (select all in the desktop
app, copy, paste: one track link per line, read one by one with Crossfade's token). A Spotify
playlist link gets that instruction instead of an error. Destinations: **Spotify** as before (a
real playlist); **Apple Music**: each song searched on iTunes and kept only under R2's close rule,
the friend taps it to open its Apple Music page, and a miss says `Not found on Apple Music (US)`;
**YouTube Music**: nothing is matched, each song is a button to YouTube Music's search for it,
and the page says "each opens a YouTube Music search", never "Matched". Apple Music and YouTube
Music links have no playlist on anyone's account, so songs can be removed but not added (the
song search is Spotify's). The database stores `source`, `destination` and each song's
`dest_url`, which may only point at `https://music.apple.com/` or `https://music.youtube.com/`.

**Rejected.** Reading Spotify's embed page to get a playlist (refused as unauthorized access).
Matching on YouTube Music through the API (100 units a song: about 100 songs a day for everyone).
Making playlists on the friend's Apple Music or YouTube account (needs their sign-in, ADR 0006).
Amazon Music, Tidal and Qobuz (no free public catalogue search to match against).
