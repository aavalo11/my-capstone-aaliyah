# Match-rate benchmark (PRD §8.2, Phase 11)

**Run:** 2026-12-02 and 2026-12-07 with `scripts/match-benchmark.ts`: real Apple share pages, real Spotify
searches, the server's own matching (R2). No playlists were made. **Checked by hand:** 2026-12-11, 0 wrong of 169 matched (see
**Checking by hand** for how).

**Targets (PRD §8):** matched ≥ 90%, wrong matches ≤ 2% of all tracks. Below 80% matched or above 5% wrong
means CB-01's unknown came true: an ADR, and a decision on S9, before any polish.

## Results

Five of the founder's own Apple Music playlists, 183 songs. A sixth, *chilling* (108 songs), was refused by
R1's 100-song limit and isn't counted.

| Playlist | Songs | Run 1: as built (Dec 2) | Run 2: with ADR 0041 | Wrong (by hand) | Time to match (run 2) |
|---|---|---|---|---|---|
| 70 degrees out | 53 | 51 (96.2%) | 51 (96.2%) | 0 | 4.3 s |
| gym. | 35 | 30 (85.7%) | 32 (91.4%) | 0 | 3.3 s |
| chronically online | 36 | 29 (80.6%) | 31 (86.1%) | 0 | 4.0 s |
| tyler the creator setlist | 34 | 30 (88.2%) | 34 (100%) | 0 | 3.0 s |
| Heavy Rotation | 25 | 22 (88.0%)* | 21 (84.0%)* | 0 | 2.5 s |
| **All 5** | **183** | **162 (88.5%)** | **169 (92.3%)** | **0 of 183 (0%)** | 17.1 s in all |

**Run 1 found a bug.** Spotify's search returned nothing for titles with a "(feat. …)" in them, so songs Spotify
has showed as "Not found". ADR 0041 searches without the featured-artist part; R2 still compares the full
title and length, so nothing looser is accepted. Run 2 is the same five playlists with that fix.

\* **Heavy Rotation isn't a like-for-like comparison.** Apple rebuilds it from listening history, and 8 of
its 25 songs changed between Dec 2 and Dec 7. On the four playlists that didn't change, run 2 matched
148 of 158 (93.7%), up from 140 (88.6%). Run 2's rows come from Dec 2 for *70 degrees out*, *gym.* and
*tyler*, and from Dec 7 for the other two, because those two sheets were overwritten on Dec 2.

Every match is `close` (R2): v1 reads no ISRCs, so there are no `exact` matches (ADR 0012). **Time to match**
is reading the Apple page plus every Spotify search, from this computer. It isn't the sender's whole
5-second budget, which also covers pasting.

## The 14 songs run 2 didn't match

Shown as `Not found on Spotify (US)`; no other recording was put in their place (PRD R2).

| Why | Songs | Count |
|---|---|---|
| Spotify only has a remaster, named differently | Silver Springs (×2), Beautiful Boy (Darling Boy) (×2), Bennie and the Jets (×2), Landslide | 7 |
| Artist credited differently ("Prince & The Revolution") | Purple Rain (×2) | 2 |
| A different edit or version on Spotify | Don't You Worry Child (Radio Edit), Hit the Quan (Original Version), I Don't F**k With You, Time to Pretend | 4 |
| No candidate found | Kiss Me Thru the Phone | 1 |

Four songs are in both *chronically online* and *Heavy Rotation*, so they count twice.

**Open question for the founder:** is a remaster "the same recording"? If yes, up to 7 more could match (96.2%), but
that's a PRD R2 change and needs its own ADR. If no, today's behavior is right and these stay unmatched.

## Risks this run showed

- **Spotify's rate limit.** On Dec 2, several runs back to back got `429` and then `QUOTA_EXCEEDED`.
  The benchmark uses the same Spotify app as the live site, so while that lasts, the live site can't
  make links either. The script now waits 30 s between playlists (`--pause`). Don't run it close to a demo.
- **Apple's own playlists change.** Benchmark with playlists a person made, not Heavy Rotation or Replay.

## Next

None of the 14 will be filled with a different recording (PRD R2). Some may be the same recording that the
matching missed. These are guesses until someone listens to them, and each change needs its own ADR, tests
and a benchmark rerun:

- **Purple Rain (×2):** likely the same recording, credited to a different artist name on Spotify.
  Possible fix: let R2's artist check accept a band's lead artist ("Prince & The Revolution" → "Prince").
- **Kiss Me Thru the Phone:** Spotify returned no candidates at all, though it very likely has the song.
  The artist name "Soulja Boy Tell 'Em" probably breaks the search. Possible fix: retry with a shorter
  artist name when the first search returns nothing.
- **Time to Pretend, I Don't F\*\*k With You:** Spotify has a song with the same name that failed the length
  or explicit check. Listen first: if they're the same recording, look at why R2 refused them.
- **Remasters (7):** waiting on the founder's decision (above).
- **Don't You Worry Child (Radio Edit only), Hit the Quan (Original Version only):** different versions.
  Staying unmatched is correct.

## Checking by hand

For each row, open the Spotify link and mark **Right?**: `✓` the same recording, or `✗` with why: a different
song, or a live, sped-up, karaoke or remix version of a studio original (PRD §8). Then count the ✗s into
**Wrong** above. Unmatched songs are listed after each table: check whether Spotify really doesn't have them.

**How it was checked (2026-12-11).** Claude compared all 169 rows by title and artist: every one is the same
song by the same artist, differing only in capitals, "&" vs "and", or a featured artist moved from the title
to Spotify's artist list. R2 had already checked length (±3 s) and the explicit flag. The founder listened to
the five special versions: *Feel So Close (Radio Edit)*, *Die For You (Remix)*, *Swimming Pools (Drank)
[Black Hippy Remix]*, *Suit & Tie (feat. JAY-Z)* and *Close to Me*. All five are right. The two remixes are
remixes in the founder's Apple playlist too, so matching the remix is correct (giving the original would
substitute a different recording, PRD R2). The other 164 weren't listened to one by one.

### 70 degrees out (51 of 53)

https://music.apple.com/us/playlist/70-degrees-out/pl.u-LdbqEzvu2jzpe8D

| # | Apple Music | Length | Spotify match | Right? |
|---|---|---|---|---|
| 1 | Babydoll · Dominic Fike | 1:38 | [Babydoll · Dominic Fike](https://open.spotify.com/track/7yNf9YjeO5JXUE3JEBgnYc) | ✓ |
| 2 | Breathe · Malcolm Todd | 2:56 | [Breathe · Malcolm Todd](https://open.spotify.com/track/3rKjT23XeGg3pbqE1T1fpd) | ✓ |
| 3 | White Keys · Dominic Fike | 2:24 | [WHITE KEYS · Dominic Fike](https://open.spotify.com/track/5ViLKrbyL3HD6wsq3AB9eI) | ✓ |
| 4 | Earrings · Malcolm Todd | 2:32 | [Earrings · Malcolm Todd](https://open.spotify.com/track/0eAuGrXyGFYwur9ARUe7LJ) | ✓ |
| 5 | Roommates · Malcolm Todd | 3:35 | [Roommates · Malcolm Todd](https://open.spotify.com/track/5vPUv0xziXbV4lnWeVNXNq) | ✓ |
| 6 | Sweet Boy · Malcolm Todd | 3:00 | [Sweet Boy · Malcolm Todd](https://open.spotify.com/track/59c2xv2kMzYM6HR9oY6BIa) | ✓ |
| 7 | Chest Pain (I Love) · Malcolm Todd | 3:21 | [Chest Pain (I Love) · Malcolm Todd](https://open.spotify.com/track/3gPYoFtn70aTgl546XVSET) | ✓ |
| 8 | Pink + White · Frank Ocean | 3:05 | [Pink + White · Frank Ocean](https://open.spotify.com/track/3xKsf9qdS1CyvXSMEid6g8) | ✓ |
| 9 | Good Days · SZA | 4:38 | [Good Days · SZA](https://open.spotify.com/track/78taBbkW8AioCyPx8lWZR1) | ✓ |
| 10 | Bad Habit · Steve Lacy | 3:52 | [Bad Habit · Steve Lacy](https://open.spotify.com/track/4k6Uh1HXdhtusDW5y8Gbvy) | ✓ |
| 11 | Normal Girl · SZA | 4:14 | [Normal Girl · SZA](https://open.spotify.com/track/5fQBa4wkmq28xpSLOQ202K) | ✓ |
| 12 | NOBLE · F3miii | 3:06 | [NOBLE · F3miii](https://open.spotify.com/track/4Jsus7N4d8hFB2G9gcRdBv) | ✓ |
| 13 | You Know You Like It · DJ Snake & AlunaGeorge | 4:07 | [You Know You Like It · DJ Snake, AlunaGeorge](https://open.spotify.com/track/57kR5SniQIbsbVoIjjOUDa) | ✓ |
| 14 | Feel So Close (Radio Edit) · Calvin Harris | 3:26 | [Feel So Close - Radio Edit · Calvin Harris](https://open.spotify.com/track/1gihuPhrLraKYrJMAEONyc) | ✓ |
| 15 | Legendary Lovers · Katy Perry | 3:44 | [Legendary Lovers · Katy Perry](https://open.spotify.com/track/5Uc37Y6FijZcM538PqqkWd) | ✓ |
| 16 | I Saw Your Face · Malcolm Todd | 3:10 | [I Saw Your Face · Malcolm Todd](https://open.spotify.com/track/3cLBx0lEWPKSM99hx5RVcx) | ✓ |
| 17 | Anything Could Happen · Ellie Goulding | 4:46 | [Anything Could Happen · Ellie Goulding](https://open.spotify.com/track/7C7yqFTM0ncyJ04GIKrxdV) | ✓ |
| 18 | WE ON GO · BIA | 2:49 | [WE ON GO · BIA](https://open.spotify.com/track/0ln6XoVvlFsGqrO5Y2kzx8) | ✓ |
| 20 | MUTT · Leon Thomas | 3:13 | [MUTT · Leon Thomas](https://open.spotify.com/track/1mh9eHVRdNhzryG43PXdW1) | ✓ |
| 21 | Habits (Stay High) · Tove Lo | 3:29 | [Habits (Stay High) · Tove Lo](https://open.spotify.com/track/14OxJlLdcHNpgsm4DRwDOB) | ✓ |
| 22 | Animals · Maroon 5 | 3:51 | [Animals · Maroon 5](https://open.spotify.com/track/2bL2gyO6kBdLkNSkxXNh6x) | ✓ |
| 23 | Centuries · Fall Out Boy | 3:48 | [Centuries · Fall Out Boy](https://open.spotify.com/track/04aAxqtGp5pv12UXAg4pkq) | ✓ |
| 24 | Sugar on My Tongue · Tyler, The Creator | 2:33 | [Sugar On My Tongue · Tyler, The Creator](https://open.spotify.com/track/6xV7Be6XEvkSnighmh2Tzj) | ✓ |
| 25 | Ring Ring Ring · Tyler, The Creator | 3:22 | [Ring Ring Ring · Tyler, The Creator](https://open.spotify.com/track/1lTqq0aC6r2bXLviQ3oaVt) | ✓ |
| 26 | Judge Judy · Tyler, The Creator | 4:30 | [Judge Judy · Tyler, The Creator](https://open.spotify.com/track/6ie0uyyvOKTTuIFBMPiNIl) | ✓ |
| 27 | What a Feeling · One Direction | 3:21 | [What a Feeling · One Direction](https://open.spotify.com/track/0iSWAT0EL8TwmzcgBjKMh6) | ✓ |
| 28 | Hey Angel · One Direction | 4:00 | [Hey Angel · One Direction](https://open.spotify.com/track/4fLTtg48X0QtKrj0Jv8I3v) | ✓ |
| 29 | Why Don't We Go There · One Direction | 2:54 | [Why Don't We Go There · One Direction](https://open.spotify.com/track/2pFEbA6GdNxBOMn9Egvowm) | ✓ |
| 30 | party 4 u · Charli xcx | 4:57 | [party 4 u · Charli xcx](https://open.spotify.com/track/2RdEC8Ff83WkX7kDVCHseE) | ✓ |
| 31 | All The Things She Said · t.A.T.u. | 3:34 | [All The Things She Said · t.A.T.u.](https://open.spotify.com/track/4bJygwUKrRgq1stlNXcgMg) | ✓ |
| 32 | Can’t Catch Me Now (from The Hunger Games: The Ballad of Songbirds & Snakes) · Olivia Rodrigo | 3:25 | [Can’t Catch Me Now - from The Hunger Games: The Ballad of Songbirds & Snakes · Olivia Rodrigo](https://open.spotify.com/track/56xHMIfQPoe0prrSi3BGhf) | ✓ |
| 33 | Never Be the Same · Camila Cabello | 3:47 | [Never Be the Same · Camila Cabello](https://open.spotify.com/track/4eWQlBRaTjPPUlzacqEeoQ) | ✓ |
| 34 | Fame is a Gun · Addison Rae | 3:03 | [Fame is a Gun · Addison Rae](https://open.spotify.com/track/7B3BwNecBhKvNwSMOOl7Gk) | ✓ |
| 35 | Close to Me · Ellie Goulding, Diplo & Swae Lee | 3:03 | [Close To Me (with Diplo) (feat. Swae Lee) · Ellie Goulding, Diplo, Swae Lee](https://open.spotify.com/track/5JEx7HbmvHQQswJCsoo9rA) | ✓ |
| 36 | my way · Olivia Rodrigo | 3:01 | [my way · Olivia Rodrigo](https://open.spotify.com/track/4Ilw2lD6z4WBqh65vUUZUf) | ✓ |
| 37 | stupid song · Olivia Rodrigo | 3:30 | [stupid song · Olivia Rodrigo](https://open.spotify.com/track/4LfCY65LvojKjWEnU7fNN4) | ✓ |
| 38 | the cure · Olivia Rodrigo | 4:57 | [the cure · Olivia Rodrigo](https://open.spotify.com/track/55pBIZO1cqoldeqpp5WR7H) | ✓ |
| 39 | American Girls · Harry Styles | 3:33 | [American Girls · Harry Styles](https://open.spotify.com/track/7gtG45ieyQzKtNKobfLd49) | ✓ |
| 40 | We Are the People · Empire Of The Sun | 4:27 | [We Are The People · Empire Of The Sun](https://open.spotify.com/track/3zEN0ii6s4DHHBpnTp3RP7) | ✓ |
| 41 | Track 10 · Charli xcx | 5:27 | [Track 10 · Charli xcx](https://open.spotify.com/track/4t9PBD27dndlf6YMBK2ROc) | ✓ |
| 42 | Suit & Tie (feat. JAŸ-Z) · Justin Timberlake | 5:26 | [Suit & Tie (feat. JAY-Z) · Justin Timberlake, JAŸ-Z](https://open.spotify.com/track/6vt0I1cw1YmAIKDJvHVIM5) | ✓ |
| 43 | oh yeah? · Steve Lacy | 2:51 | [oh yeah? · Steve Lacy](https://open.spotify.com/track/22NHkFYbgxB2Zirj29Gbp8) | ✓ |
| 44 | expectations · Olivia Rodrigo | 3:42 | [expectations · Olivia Rodrigo](https://open.spotify.com/track/25nbeJzxF3dwvtTq57QKZi) | ✓ |
| 45 | serena joy · Olivia Rodrigo | 3:06 | [serena joy · Olivia Rodrigo](https://open.spotify.com/track/6LJYBq1h5GElQO4sKFdRA9) | ✓ |
| 46 | Out of My League · Fitz and The Tantrums | 3:31 | [Out of My League · Fitz and The Tantrums](https://open.spotify.com/track/2Z5wXgysowvzl0nKGNGU0t) | ✓ |
| 48 | Obsessica · Malcolm Todd | 3:39 | [Obsessica · Malcolm Todd](https://open.spotify.com/track/77Jy02wGI2iU5HCcynsBmS) | ✓ |
| 49 | Royals · Lorde | 3:10 | [Royals · Lorde](https://open.spotify.com/track/4SDWMFvYJKtK1QPhIOeZhd) | ✓ |
| 50 | Love Me Not · Ravyn Lenae | 3:33 | [Love Me Not · Ravyn Lenae](https://open.spotify.com/track/1UNEuG9DYOWiikf00ayr52) | ✓ |
| 51 | Let It Happen · Tame Impala | 7:47 | [Let It Happen · Tame Impala](https://open.spotify.com/track/2X485T9Z5Ly0xyaghN73ed) | ✓ |
| 52 | The Heart Wants What It Wants · Selena Gomez | 3:47 | [The Heart Wants What It Wants · Selena Gomez](https://open.spotify.com/track/2dRvMEW4EwySxRUtEamSfG) | ✓ |
| 53 | My Moon My Man · Feist | 3:48 | [My Moon My Man · Feist](https://open.spotify.com/track/5FFQbvn7055P1DvgJDdCBP) | ✓ |

**Unmatched (2):** Don't You Worry Child (feat. John Martin) · Swedish House Mafia (Spotify has a near version: Don't You Worry Child - Radio Edit); Time to Pretend · MGMT (Spotify has a near version: Time to Pretend).

### gym. (32 of 35)

https://music.apple.com/us/playlist/gym/pl.u-leyl0JPHMgo4kbE

| # | Apple Music | Length | Spotify match | Right? |
|---|---|---|---|---|
| 2 | BedRock (feat. Lloyd) · Young Money | 4:48 | [BedRock · Young Money, Lloyd](https://open.spotify.com/track/3iL2l5gUqyPS6vDwJFgJTR) | ✓ |
| 3 | Whatever You Like · T.I. | 4:10 | [Whatever You Like · T.I.](https://open.spotify.com/track/1IAzD1muglOxOcPbUHs70R) | ✓ |
| 4 | Les · Childish Gambino | 5:17 | [Les · Childish Gambino](https://open.spotify.com/track/7ghKr0pCYyPPyp7t1FH8k4) | ✓ |
| 5 | Don't · Bryson Tiller | 3:18 | [Don't · Bryson Tiller](https://open.spotify.com/track/3pXF1nA74528Edde4of9CC) | ✓ |
| 6 | Only (feat. Drake, Lil Wayne & Chris Brown) · Nicki Minaj | 5:12 | [Only · Nicki Minaj, Drake, Lil Wayne, Chris Brown](https://open.spotify.com/track/4MRT0dDbhqFKl67WzhUbSw) | ✓ |
| 7 | Dark Red · Steve Lacy | 2:53 | [Dark Red · Steve Lacy](https://open.spotify.com/track/3EaJDYHA0KnX88JvDhL9oa) | ✓ |
| 8 | Die For You (Remix) · The Weeknd & Ariana Grande | 3:53 | [Die For You (with Ariana Grande) - Remix · The Weeknd, Ariana Grande](https://open.spotify.com/track/4JNdwEfqwFRiAeEISC8RU8) | ✓ |
| 9 | Confident (feat. Chance The Rapper) · Justin Bieber | 4:08 | [Confident · Justin Bieber, Chance the Rapper](https://open.spotify.com/track/3JsydWaf2Ev4ehaLUjj3SY) | ✓ |
| 10 | No Role Modelz · J. Cole | 4:53 | [No Role Modelz · J. Cole](https://open.spotify.com/track/68Dni7IE4VyPkTOH9mRWHr) | ✓ |
| 11 | Dead To Me · Kali Uchis | 3:20 | [Dead To Me · Kali Uchis](https://open.spotify.com/track/6FY8teauEV68PpWm3g93ub) | ✓ |
| 12 | NEW MAGIC WAND · Tyler, The Creator | 3:15 | [NEW MAGIC WAND · Tyler, The Creator](https://open.spotify.com/track/0fv2KH6hac06J86hBUTcSf) | ✓ |
| 13 | See You Again (feat. Kali Uchis) · Tyler, The Creator | 3:00 | [See You Again (feat. Kali Uchis) · Tyler, The Creator, Kali Uchis](https://open.spotify.com/track/7KA4W4McWYRpgf0fWsJZWB) | ✓ |
| 14 | Shirt · SZA | 3:02 | [Shirt · SZA](https://open.spotify.com/track/34ZAzO78a5DAVNrYIGWcPm) | ✓ |
| 15 | Starboy (feat. Daft Punk) · The Weeknd | 3:50 | [Starboy · The Weeknd, Daft Punk](https://open.spotify.com/track/38JOdzBE9kPj5UhKtqIIqQ) | ✓ |
| 16 | Meddle About · Chase Atlantic | 3:24 | [Meddle About · Chase Atlantic](https://open.spotify.com/track/5fVl28RgREvxVtGSf9OsbK) | ✓ |
| 17 | Novacane · Frank Ocean | 5:02 | [Novacane · Frank Ocean](https://open.spotify.com/track/4osgfFTICMkcGbbigdsa53) | ✓ |
| 18 | 20 Min · Lil Uzi Vert | 3:41 | [20 Min · Lil Uzi Vert](https://open.spotify.com/track/4XsZCvS0YBzIHMysIn4dXA) | ✓ |
| 19 | Young, Wild & Free (feat. Bruno Mars) · Snoop Dogg & Wiz Khalifa | 3:27 | [Young, Wild & Free (feat. Bruno Mars) · Snoop Dogg, Wiz Khalifa, Bruno Mars](https://open.spotify.com/track/5HQVUIKwCEXpe7JIHyY734) | ✓ |
| 20 | Love Me (feat. Drake & Future) · Lil Wayne | 4:15 | [Love Me · Lil Wayne, Drake, Future](https://open.spotify.com/track/2XHzzp1j4IfTNp1FTn7YFg) | ✓ |
| 21 | Bad Habit · Steve Lacy | 3:52 | [Bad Habit · Steve Lacy](https://open.spotify.com/track/4k6Uh1HXdhtusDW5y8Gbvy) | ✓ |
| 22 | Best I Ever Had · Drake | 4:18 | [Best I Ever Had · Drake](https://open.spotify.com/track/3QLjDkgLh9AOEHlhQtDuhs) | ✓ |
| 23 | Drowning (feat. Kodak Black) · A Boogie wit da Hoodie | 3:29 | [Drowning (feat. Kodak Black) · A Boogie Wit da Hoodie, Kodak Black](https://open.spotify.com/track/1f5cbQtDrykjarZVrShaDI) | ✓ |
| 24 | Work Out · J. Cole | 3:55 | [Work Out · J. Cole](https://open.spotify.com/track/2wAJTrFhCnQyNSD3oUgTZO) | ✓ |
| 26 | Potential Breakup Song · Aly & AJ | 3:40 | [Potential Breakup Song · Aly & AJ](https://open.spotify.com/track/11dxtPJKR4E0wlSr0A0t47) | ✓ |
| 27 | Swimming Pools (Drank) [Black Hippy Remix] · Kendrick Lamar | 5:15 | [Swimming Pools (Drank) - Black Hippy Remix · Kendrick Lamar](https://open.spotify.com/track/2kB3E1ne5D9EUguk7yct9g) | ✓ |
| 28 | ARE WE STILL FRIENDS? · Tyler, The Creator | 4:25 | [ARE WE STILL FRIENDS? · Tyler, The Creator](https://open.spotify.com/track/5TxRUOsGeWeRl3xOML59Ai) | ✓ |
| 29 | Neon Guts (feat. Pharrell Williams) · Lil Uzi Vert | 4:19 | [Neon Guts (feat. Pharrell Williams) · Lil Uzi Vert, Pharrell Williams](https://open.spotify.com/track/1MJErNPIQUoEMu4YUUmecm) | ✓ |
| 31 | Area Codes · Kaliii | 2:19 | [Area Codes · Kaliii](https://open.spotify.com/track/7sliFe6W30tPBPh6dvZsIH) | ✓ |
| 32 | Nobody's Business (feat. Chris Brown) · Rihanna | 3:36 | [Nobody's Business · Rihanna, Chris Brown](https://open.spotify.com/track/0qJWmTaT1qvCq0brgx8k2P) | ✓ |
| 33 | fukumean · Gunna | 2:05 | [fukumean · Gunna](https://open.spotify.com/track/4rXLjWdF2ZZpXCVTfWcshS) | ✓ |
| 34 | Shake Dat Ass (Twerk Song) · Bossman Dlow | 3:17 | [Shake Dat Ass (Twerk Song) · BossMan Dlow](https://open.spotify.com/track/2e9BVVuv1Z6YYVqWtyTkep) | ✓ |
| 35 | Rich Baby Daddy (feat. Sexyy Red & SZA) · Drake | 5:19 | [Rich Baby Daddy (feat. Sexyy Red & SZA) · Drake, Sexyy Red, SZA](https://open.spotify.com/track/1yeB8MUNeLo9Ek1UEpsyz6) | ✓ |

**Unmatched (3):** Kiss Me Thru the Phone (feat. Sammie) · Soulja Boy Tell 'Em; Hit the Quan · iLoveMemphis (Spotify has a near version: Hit the Quan - Original Version); I Don't F**k With You (feat. E-40) · Big Sean (Spotify has a near version: I Don't F**k With You).
### chronically online (31 of 36)

https://music.apple.com/us/playlist/chronically-online/pl.u-LdbqEzrI2jzpe8D

| # | Apple Music | Length | Spotify match | Right? |
|---|---|---|---|---|
| 1 | Home · Edith Whiskers | 3:15 | [Home · Edith Whiskers](https://open.spotify.com/track/2qPSa6HXjzwa9sLhNGpA1T) | ✓ |
| 3 | Champagne Coast · Blood Orange | 4:54 | [Champagne Coast · Blood Orange](https://open.spotify.com/track/2KufM8PiQY4i52XhRL96Fd) | ✓ |
| 4 | Fade into You · Mazzy Star | 4:56 | [Fade Into You · Mazzy Star](https://open.spotify.com/track/1LzNfuep1bnAUR9skqdHCK) | ✓ |
| 5 | Vienna · Billy Joel | 3:34 | [Vienna · Billy Joel](https://open.spotify.com/track/7gREIuHognJFspylIDJ94p) | ✓ |
| 6 | Every Breath You Take · The Police | 4:11 | [Every Breath You Take · The Police](https://open.spotify.com/track/4U3Ggqyv2XgnS1u82HOGQX) | ✓ |
| 8 | There Is a Light That Never Goes Out · The Smiths | 4:04 | [There Is a Light That Never Goes Out · The Smiths](https://open.spotify.com/track/5XuomxDuphR0zmL943NO8Z) | ✓ |
| 9 | Pink Matter (feat. André 3000) · Frank Ocean | 4:29 | [Pink Matter · Frank Ocean, André 3000](https://open.spotify.com/track/1fOkmYW3ZFkkjIdOZSf596) | ✓ |
| 10 | Lover, You Should've Come Over · Jeff Buckley | 6:44 | [Lover, You Should've Come Over · Jeff Buckley](https://open.spotify.com/track/6Jv7kjGkhY2fT4yuBF3aTz) | ✓ |
| 11 | Silver Soul · Beach House | 4:59 | [Silver Soul · Beach House](https://open.spotify.com/track/2LZ2CNbcbJrwh53pitRgom) | ✓ |
| 12 | Iris · The Goo Goo Dolls | 4:50 | [Iris · The Goo Goo Dolls](https://open.spotify.com/track/6vrUTGn5p8IrfTZ0J6sIVM) | ✓ |
| 13 | Spring Into Summer · Lizzy McAlpine | 4:23 | [Spring Into Summer · Lizzy McAlpine](https://open.spotify.com/track/6oCXDaFZYL7sHnowv6pdXb) | ✓ |
| 14 | back to friends · sombr | 3:19 | [back to friends · sombr](https://open.spotify.com/track/0FTmksd2dxiE5e3rWyJXs6) | ✓ |
| 15 | Piano Man · Billy Joel | 5:39 | [Piano Man · Billy Joel](https://open.spotify.com/track/70C4NyhjD5OZUMzvWZ3njJ) | ✓ |
| 16 | Hopelessly Devoted to You · Olivia Newton-John | 3:03 | [Hopelessly Devoted To You · Olivia Newton-John](https://open.spotify.com/track/5nNpVC9AC6DWgrT5RX0e0b) | ✓ |
| 17 | Baby Came Home 2 / Valentines · The Neighbourhood | 6:31 | [Baby Came Home 2 / Valentines · The Neighbourhood](https://open.spotify.com/track/40gvh6jP5qxMJuMmF9lG9A) | ✓ |
| 18 | No One Noticed · The Marías | 3:57 | [No One Noticed · The Marías](https://open.spotify.com/track/3siwsiaEoU4Kuuc9WKMUy5) | ✓ |
| 19 | Sailor Song · Gigi Perez | 3:32 | [Sailor Song · Gigi Perez](https://open.spotify.com/track/21IYMdzTrzSe191Cy5eMap) | ✓ |
| 20 | Creep · Radiohead | 3:59 | [Creep · Radiohead](https://open.spotify.com/track/70LcF31zb1H0PyJoS1Sx1r) | ✓ |
| 21 | Linger · The Cranberries | 4:35 | [Linger · The Cranberries](https://open.spotify.com/track/3HHehSGzW9dhs2V7Sod4jX) | ✓ |
| 22 | Let Down · Radiohead | 4:00 | [Let Down · Radiohead](https://open.spotify.com/track/2fuYa3Lx06QQJAm0MjztKr) | ✓ |
| 23 | No Surprises · Radiohead | 3:49 | [No Surprises · Radiohead](https://open.spotify.com/track/10nyNJ6zNy2YVYLrcwLccB) | ✓ |
| 24 | King For A Day (feat. Kellin Quinn) · Pierce the Veil | 3:56 | [King For A Day · Pierce The Veil, Kellin Quinn](https://open.spotify.com/track/1IT0WQk5J8NsaeII8ktdlZ) | ✓ |
| 25 | Sparks · Coldplay | 3:47 | [Sparks · Coldplay](https://open.spotify.com/track/7csb4IPlXxsCdlIiFJBger) | ✓ |
| 27 | Everybody Here Wants You · Jeff Buckley | 4:47 | [Everybody Here Wants You · Jeff Buckley](https://open.spotify.com/track/2bcvooA6HEmVUneEGJnNZD) | ✓ |
| 28 | Headlock · Imogen Heap | 3:35 | [Headlock · Imogen Heap](https://open.spotify.com/track/63Pi2NAx5yCgeLhCTOrEou) | ✓ |
| 29 | Bring Me to Life · Evanescence | 3:56 | [Bring Me To Life · Evanescence](https://open.spotify.com/track/0COqiPhxzoWICwFCS4eZcp) | ✓ |
| 30 | Love Me · JMSN | 4:33 | [Love Me · JMSN](https://open.spotify.com/track/3dkWBNGauRAVVgc5Ignoud) | ✓ |
| 31 | Bitter Sweet Symphony · The Verve | 5:57 | [Bitter Sweet Symphony · The Verve](https://open.spotify.com/track/0vj73SU5JYgR8I0CBwYZ1O) | ✓ |
| 33 | Dirty Diana · Michael Jackson | 4:43 | [Dirty Diana · Michael Jackson](https://open.spotify.com/track/5sqPn6Z32jbyYI59O8D9lg) | ✓ |
| 34 | Glory Box · Portishead | 5:09 | [Glory Box · Portishead](https://open.spotify.com/track/3Ty7OTBNSigGEpeW2PqcsC) | ✓ |
| 36 | I Only Have Eyes for You · The Flamingos | 3:22 | [I Only Have Eyes for You · The Flamingos](https://open.spotify.com/track/4SGqI06L9sV9YtYgSF2c2R) | ✓ |

**Unmatched (5):** Silver Springs · Fleetwood Mac (Spotify has a near version: Silver Springs - 2004 Remaster); Landslide (Remastered) · Fleetwood Mac; Beautiful Boy (Darling Boy) · John Lennon (Spotify has a near version: Beautiful Boy (Darling Boy) - Remastered 2010); Purple Rain · Prince & The Revolution; Bennie and the Jets (2014 Remaster) · Elton John.

### tyler the creator setlist (34 of 34)

https://music.apple.com/us/playlist/tyler-the-creator-setlist/pl.u-LdbqEgjs2jzpe8D

| # | Apple Music | Length | Spotify match | Right? |
|---|---|---|---|---|
| 1 | St. Chroma (feat. Daniel Caesar) · Tyler, The Creator | 3:17 | [St. Chroma (feat. Daniel Caesar) · Tyler, The Creator, Daniel Caesar](https://open.spotify.com/track/1QoyuMHNBe7lg3YW4Qtll4) | ✓ |
| 2 | Rah Tah Tah · Tyler, The Creator | 2:45 | [Rah Tah Tah · Tyler, The Creator](https://open.spotify.com/track/5RePVWy39tLpHH0WwXgBsK) | ✓ |
| 3 | Noid · Tyler, The Creator | 4:44 | [Noid · Tyler, The Creator](https://open.spotify.com/track/1tnZxHryc2wWtjUZC1LQw5) | ✓ |
| 4 | Darling, I (feat. Teezo Touchdown) · Tyler, The Creator | 4:14 | [Darling, I (feat. Teezo Touchdown) · Tyler, The Creator, Teezo Touchdown](https://open.spotify.com/track/0VaeksJaXy5R1nvcTMh3Xk) | ✓ |
| 5 | I Killed You · Tyler, The Creator | 2:48 | [I Killed You · Tyler, The Creator](https://open.spotify.com/track/3GdwjAsCsoE79ObhsJFyYb) | ✓ |
| 6 | Judge Judy · Tyler, The Creator | 4:30 | [Judge Judy · Tyler, The Creator](https://open.spotify.com/track/6ie0uyyvOKTTuIFBMPiNIl) | ✓ |
| 7 | Sticky (feat. GloRilla, Sexyy Red & Lil Wayne) · Tyler, The Creator | 4:16 | [Sticky (feat. GloRilla, Sexyy Red & Lil Wayne) · Tyler, The Creator, GloRilla, Sexyy Red, Lil Wayne](https://open.spotify.com/track/3tFed7YsjGnIfxeLEQwx3R) | ✓ |
| 8 | Take Your Mask Off (feat. Daniel Caesar & Latoiya Williams) · Tyler, The Creator | 4:14 | [Take Your Mask Off (feat. Daniel Caesar & LaToiya Williams) · Tyler, The Creator, Daniel Caesar, LaToiya Williams](https://open.spotify.com/track/4BSR9I4ExlCJdXJo2GpBD5) | ✓ |
| 9 | Tomorrow · Tyler, The Creator | 3:02 | [Tomorrow · Tyler, The Creator](https://open.spotify.com/track/3yw3m8wgRB4ptDyAvtdhq5) | ✓ |
| 10 | IGOR'S THEME · Tyler, The Creator | 3:21 | [IGOR'S THEME · Tyler, The Creator](https://open.spotify.com/track/51RN0kzWd7xeR4th5HsEtW) | ✓ |
| 11 | GONE, GONE / THANK YOU · Tyler, The Creator | 6:15 | [GONE, GONE / THANK YOU · Tyler, The Creator](https://open.spotify.com/track/1hz7SRTGUNAtIQ46qiNv2p) | ✓ |
| 12 | I THINK · Tyler, The Creator | 3:32 | [I THINK · Tyler, The Creator](https://open.spotify.com/track/4f8Mh5wuWHOsfXtzjrJB3t) | ✓ |
| 13 | EARFQUAKE · Tyler, The Creator | 3:10 | [EARFQUAKE · Tyler, The Creator](https://open.spotify.com/track/5hVghJ4KaYES3BFUATCYn0) | ✓ |
| 14 | Yonkers · Tyler, The Creator | 4:09 | [Yonkers · Tyler, The Creator](https://open.spotify.com/track/1nwkSqzTyXBk6XF796EOav) | ✓ |
| 15 | Tron Cat · Tyler, The Creator | 4:14 | [Tron Cat · Tyler, The Creator](https://open.spotify.com/track/3o3K5bwHFP36MqOLa0WSw3) | ✓ |
| 16 | She (feat. Frank Ocean) · Tyler, The Creator | 4:13 | [She · Tyler, The Creator, Frank Ocean](https://open.spotify.com/track/0SA0mMXWh23raZ6xzOCU2V) | ✓ |
| 17 | Tamale · Tyler, The Creator | 2:46 | [Tamale · Tyler, The Creator](https://open.spotify.com/track/60b6B2ULC85t4Y5IjZvP7A) | ✓ |
| 18 | Rusty (feat. Domo Genesis & Earl Sweatshirt) · Tyler, The Creator | 5:10 | [Rusty (feat. Domo Genesis & Earl Sweatshirt) · Tyler, The Creator, Domo Genesis, Earl Sweatshirt](https://open.spotify.com/track/4oQkcfukOHfKsmeoeXQLWC) | ✓ |
| 19 | IFHY (feat. Pharrell Williams) · Tyler, The Creator | 5:19 | [IFHY (feat. Pharrell) · Tyler, The Creator, Pharrell Williams](https://open.spotify.com/track/0NjW4SKY3gbfl2orl1p8hr) | ✓ |
| 20 | LUMBERJACK · Tyler, The Creator | 2:18 | [LUMBERJACK · Tyler, The Creator](https://open.spotify.com/track/0BiK5BbYNFLb88CCOxBFJe) | ✓ |
| 21 | SWEET / I THOUGHT YOU WANTED TO DANCE (feat. Brent Faiyaz & Fana Hues) · Tyler, The Creator | 9:48 | [SWEET / I THOUGHT YOU WANTED TO DANCE (feat. Brent Faiyaz & Fana Hues) · Tyler, The Creator, Brent Faiyaz, Fana Hues](https://open.spotify.com/track/3EG9FJ0ToLfgnc1IG2Z1wz) | ✓ |
| 22 | DOGTOOTH · Tyler, The Creator | 2:41 | [DOGTOOTH · Tyler, The Creator](https://open.spotify.com/track/6OfOzTitafSnsaunQLuNFw) | ✓ |
| 23 | SORRY NOT SORRY · Tyler, The Creator | 3:26 | [SORRY NOT SORRY · Tyler, The Creator](https://open.spotify.com/track/410ZZP746AQeiywhKvXWCo) | ✓ |
| 24 | DEATHCAMP (feat. Cole Alexander) · Tyler, The Creator | 3:10 | [DEATHCAMP (feat. Cole Alexander) · Tyler, The Creator, Cole Alexander](https://open.spotify.com/track/1dXYBALYTj3AMxa8hgiQhA) | ✓ |
| 25 | 2SEATER (feat. Aaron Shaw, Samantha Nelson, and Austin Feinstein) · Tyler, The Creator | 6:50 | [2SEATER (feat. Aaron Shaw, Samantha Nelson & Austin Feinstein) · Tyler, The Creator, Aaron Shaw, Samantha Nelson, Austin Feinstein](https://open.spotify.com/track/6Xw3iWrQKgArwlRhVuU9CK) | ✓ |
| 26 | SMUCKERS (feat. Lil Wayne and Kanye West) · Tyler, The Creator | 5:34 | [SMUCKERS (feat. Lil Wayne & Kanye West) · Tyler, The Creator, Lil Wayne, Kanye West](https://open.spotify.com/track/078C2jXg7XsMgW78Gfx1JA) | ✓ |
| 27 | Boredom (feat. Rex Orange County & Anna of the North) · Tyler, The Creator | 5:21 | [Boredom (feat. Rex Orange County & Anna of the North) · Tyler, The Creator, Rex Orange County, Anna of the North](https://open.spotify.com/track/5WNYg3usc6H8N3MBEp4zVk) | ✓ |
| 28 | Who Dat Boy (feat. A$AP Rocky) · Tyler, The Creator | 3:25 | [Who Dat Boy (feat. A$AP Rocky) · Tyler, The Creator, A$AP Rocky](https://open.spotify.com/track/21yRtB6B8EMounImAfHRCP) | ✓ |
| 29 | WUSYANAME (feat. YoungBoy Never Broke Again & Ty Dolla $ign) · Tyler, The Creator | 2:02 | [WUSYANAME (feat. Youngboy Never Broke Again & Ty Dolla $ign) · Tyler, The Creator, YoungBoy Never Broke Again, Ty Dolla $ign](https://open.spotify.com/track/5B0kgjHULYJhAQkK5XsMoC) | ✓ |
| 30 | Thought I Was Dead (feat. ScHoolboy Q & Santigold) · Tyler, The Creator | 3:27 | [Thought I Was Dead (feat. ScHoolboy Q & Santigold) · Tyler, The Creator, ScHoolboy Q, Santigold](https://open.spotify.com/track/2aYHxnMF2umAavtgBvmkY1) | ✓ |
| 31 | Like Him (feat. Lola Young) · Tyler, The Creator | 4:38 | [Like Him (feat. Lola Young) · Tyler, The Creator, Lola Young](https://open.spotify.com/track/6jbYpRPTEFl1HFKHk1IC0m) | ✓ |
| 32 | See You Again (feat. Kali Uchis) · Tyler, The Creator | 3:00 | [See You Again (feat. Kali Uchis) · Tyler, The Creator, Kali Uchis](https://open.spotify.com/track/7KA4W4McWYRpgf0fWsJZWB) | ✓ |
| 33 | Balloon (feat. Doechii) · Tyler, The Creator | 2:34 | [Balloon (feat. Doechii) · Tyler, The Creator, Doechii](https://open.spotify.com/track/35D1RA5uVFVhMc1qX80TaQ) | ✓ |
| 34 | I Hope You Find Your Way Home · Tyler, The Creator | 4:30 | [I Hope You Find Your Way Home · Tyler, The Creator](https://open.spotify.com/track/0pvZCv4JOS5WBu7JITYef6) | ✓ |
### Heavy Rotation (21 of 25)

https://music.apple.com/us/playlist/heavy-rotation/pl.pm-8e975ad16716041cf2222206db2be610

| # | Apple Music | Length | Spotify match | Right? |
|---|---|---|---|---|
| 1 | My Moon My Man · Feist | 3:48 | [My Moon My Man · Feist](https://open.spotify.com/track/5FFQbvn7055P1DvgJDdCBP) | ✓ |
| 2 | party 4 u · Charli xcx | 4:57 | [party 4 u · Charli xcx](https://open.spotify.com/track/2RdEC8Ff83WkX7kDVCHseE) | ✓ |
| 3 | Roommates · Malcolm Todd | 3:35 | [Roommates · Malcolm Todd](https://open.spotify.com/track/5vPUv0xziXbV4lnWeVNXNq) | ✓ |
| 4 | MUTT · Leon Thomas | 3:13 | [MUTT · Leon Thomas](https://open.spotify.com/track/1mh9eHVRdNhzryG43PXdW1) | ✓ |
| 5 | Champagne Coast · Blood Orange | 4:54 | [Champagne Coast · Blood Orange](https://open.spotify.com/track/2KufM8PiQY4i52XhRL96Fd) | ✓ |
| 6 | Glory Box · Portishead | 5:09 | [Glory Box · Portishead](https://open.spotify.com/track/3Ty7OTBNSigGEpeW2PqcsC) | ✓ |
| 7 | Creep · Radiohead | 3:59 | [Creep · Radiohead](https://open.spotify.com/track/70LcF31zb1H0PyJoS1Sx1r) | ✓ |
| 8 | Spring Into Summer · Lizzy McAlpine | 4:23 | [Spring Into Summer · Lizzy McAlpine](https://open.spotify.com/track/6oCXDaFZYL7sHnowv6pdXb) | ✓ |
| 9 | oh yeah? · Steve Lacy | 2:51 | [oh yeah? · Steve Lacy](https://open.spotify.com/track/22NHkFYbgxB2Zirj29Gbp8) | ✓ |
| 10 | Pink Matter (feat. André 3000) · Frank Ocean | 4:29 | [Pink Matter · Frank Ocean, André 3000](https://open.spotify.com/track/1fOkmYW3ZFkkjIdOZSf596) | ✓ |
| 11 | Pink + White · Frank Ocean | 3:05 | [Pink + White · Frank Ocean](https://open.spotify.com/track/3xKsf9qdS1CyvXSMEid6g8) | ✓ |
| 12 | serena joy · Olivia Rodrigo | 3:06 | [serena joy · Olivia Rodrigo](https://open.spotify.com/track/6LJYBq1h5GElQO4sKFdRA9) | ✓ |
| 13 | All The Things She Said · t.A.T.u. | 3:34 | [All The Things She Said · t.A.T.u.](https://open.spotify.com/track/4bJygwUKrRgq1stlNXcgMg) | ✓ |
| 14 | Headlock · Imogen Heap | 3:35 | [Headlock · Imogen Heap](https://open.spotify.com/track/63Pi2NAx5yCgeLhCTOrEou) | ✓ |
| 15 | Lover, You Should've Come Over · Jeff Buckley | 6:44 | [Lover, You Should've Come Over · Jeff Buckley](https://open.spotify.com/track/6Jv7kjGkhY2fT4yuBF3aTz) | ✓ |
| 17 | Everybody Here Wants You · Jeff Buckley | 4:47 | [Everybody Here Wants You · Jeff Buckley](https://open.spotify.com/track/2bcvooA6HEmVUneEGJnNZD) | ✓ |
| 19 | Dirty Diana · Michael Jackson | 4:43 | [Dirty Diana · Michael Jackson](https://open.spotify.com/track/5sqPn6Z32jbyYI59O8D9lg) | ✓ |
| 20 | Sailor Song · Gigi Perez | 3:32 | [Sailor Song · Gigi Perez](https://open.spotify.com/track/21IYMdzTrzSe191Cy5eMap) | ✓ |
| 21 | Piano Man · Billy Joel | 5:39 | [Piano Man · Billy Joel](https://open.spotify.com/track/70C4NyhjD5OZUMzvWZ3njJ) | ✓ |
| 22 | Linger · The Cranberries | 4:35 | [Linger · The Cranberries](https://open.spotify.com/track/3HHehSGzW9dhs2V7Sod4jX) | ✓ |
| 23 | Vienna · Billy Joel | 3:34 | [Vienna · Billy Joel](https://open.spotify.com/track/7gREIuHognJFspylIDJ94p) | ✓ |

**Unmatched (4):** Silver Springs · Fleetwood Mac (Spotify has a near version: Silver Springs - 2004 Remaster); Purple Rain · Prince & The Revolution; Beautiful Boy (Darling Boy) · John Lennon (Spotify has a near version: Beautiful Boy (Darling Boy) - Remastered 2010); Bennie and the Jets (2014 Remaster) · Elton John.
