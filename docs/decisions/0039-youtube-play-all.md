# 0039 · YouTube Music links match songs to videos and get one Play all button

**Date.** 2026-12-02
**Status.** Decided. Extends ADR 0038. Evidence: NONE (founder request, S22).

**Context.** The founder: "it doesnt make a youtube music playlist link only the specific
songs", then "try the youtube playlist". A saved playlist needs Crossfade's own YouTube channel
signed in through Google (OAuth) and costs about 150 of the 10,000 daily API units per song.
Finding each song's video costs 100 units (a search) either way. Checked 2026-12-02: YouTube's
`watch_videos?video_ids=…` link still answers with a 303 to a playlist of those videos, no key.

**Decision.** Sent to YouTube Music, each song is searched on YouTube (Music category, 5
results) and kept only under R2's close rule: same title, primary artist, length within 3 s.
In practice that is the artist's "- Topic" audio, not a music video with an intro. A match
opens on YouTube Music; the friend page gets **Play all on YouTube**, the `watch_videos` link
of the matches in order (up to 50), named with the link's name (`&title=`, checked 2026-12-02). Songs not matched, or past the first 25 a link searches,
or after the day's quota runs out, keep their YouTube Music search button, labelled as a search.
No key, or no quota at all, means every song is a search button, as in ADR 0038. Nothing is
stored that isn't already: the video id is `dest_id`.

**Rejected for now.** A saved playlist on a Crossfade channel: needs the founder's OAuth setup
and halves how many songs a day fit; it can replace the Play all link later with the same
matches. Taking the first search result (a music video, a cover or a live take would get
through: R2 forbids substituting a different recording).
