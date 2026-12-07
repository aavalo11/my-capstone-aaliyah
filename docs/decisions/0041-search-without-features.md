# 0041 · Search Spotify without the "(feat. …)" part of Apple's title

**Date.** 2026-12-02
**Status.** Decided. Changes architecture §5 ("the raw Apple title"). Found by the PRD §8 benchmark.

**Context.** The first benchmark run (`docs/research/match-benchmark.md`, 5 playlists, 183
songs) matched 88.5%, under the 90% target. 10 of the 21 misses had a feature in Apple's
title, like *Pink Matter (feat. André 3000)*. Spotify keeps features in the artist list, not
the title, so `track:"Pink Matter (feat. André 3000)"` returned **0 results** for all four
songs checked by hand; without the feature, the right song came back first each time. R2
already drops feature segments when *comparing* titles; only the query kept them.

**Decision.** The query's title drops the same feature segments R2's normalization does
(`(feat. …)`, `[ft. …]`, `(with …)`, and a trailing `- feat. …`). Nothing else changes: the
rest of the title is still sent as Apple wrote it, and R2's checks (title, primary artist,
±3 s, explicit) still decide every match. *Remix*, *Live*, *Remastered* and the like stay in.

**Rejected.** Sending the normalized title (it also strips punctuation, which Spotify's field
search needs for titles like *I Don't F\*\*k With You*). Loosening R2 to accept *Remastered*
titles: a different question, left to the founder after the second run.
