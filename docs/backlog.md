# Lab 3 Backlog — Crossfade

**Status:** draft. Research closed at two interviews (W01, W02; ADR 0033): the evidence for S7 is split.
**Last updated:** 2026-12-02. S22 (any direction between Apple Music, Spotify and YouTube Music,
ADR 0038) added to the holding pen. Earlier the same day: S13 rewritten and built (Friends, ADR 0036; friend profiles, ADR 0037); S17 reworded for one Playlists list (ADR 0034); S21 (welcome
screen, ADR 0035) added to the holding pen. Before that, 2026-11-19: S7 AC 4 allows a labelled near-version link (ADR 0026); S19
(sender edits a sent playlist) and S20 (playlist page with cover and owner, ADR 0025) added to
the holding pen. Before that, 2026-11-05: S16 (search Spotify to build a playlist) added to the holding
pen, with a W02/W03 question. Before that, 2026-09-27: S6, S7, S8, the MoSCoW board, and the
MVP slice were brought in line with `02-prd.md` (§11) and ADR 0006.

Every story below carries a pointer back to evidence. Stories with no evidence are
kept in a holding pen and are not eligible for MUST until evidence exists.

---

## 1. The job, stated without the app

| ID | Job story | Evidence strength |
|---|---|---|
| **J1** | When I'm somewhere with bad signal, help me already have the music on my phone, so I'm not stuck in silence. | Strong — raised 4x unprompted in W01 |
| **J2** | When I'm DJing an event, help the songs play in the intended order and transition cleanly, so the set doesn't stall between tracks. | Moderate — W01 (DJs at KTP events; transition need from interviewer recall, not notes) |
| **J3** | When I love an artist, help my money reach them instead of renting them. | Moderate — W01 |
| **J4** | When my friends and I listen together, help everyone contribute without first negotiating platforms. | Weak — W01 says "nice to," then declines it |
| **J5** | When I've made a playlist I'm proud of, help my friend actually hear it. | **None yet — founder-sourced** |

J5 is the capstone. It is currently the least-evidenced job on the list. That is the
finding, and the rest of this document is organized around fixing it.

---

## 2. Evidence ledger

| Code | Source | Location | Status |
|---|---|---|---|
| **W01** | Interview 1 — undergrad, Spotify via family plan, DJs at KTP events | `docs/research/interview-01.md` | Conducted 2026-09-10, in person. Notes transcribed verbatim. |
| **SELF-01** | Own observed behaviour — receiving a playlist screenshot | not yet created | **Not logged.** Claimed in `01-concept-brief.md` but never recorded as an observation. |
| **CB-01** | Own logged unknown — catalog match quality | `docs/01-concept-brief.md` line 19 | Written 2026-09-17 |
| **W02** | Interview 2: Spotify user, Television, Radio and Film major | `docs/research/interview-02.md` | Conducted 2026-10-10, in person; logged 2026-11-29. Interviewer's rough notes, **not confirmed verbatim**; own questions, wording not recorded. |
| ~~W03~~ | ~~Second person, same problem~~ | — | **Dropped 2026-11-29** (ADR 0033). |

### Evidence hygiene — fix before this is presented

- `41000` in the raw notes is garbled. Do not cite a number that cannot be reconstructed.
  The usable figure from that exchange is 2 hours/day.
- `Titles` in the raw notes is almost certainly **Tidal**. Confirm before quoting.
- `Storage` is a bare word with no claim attached. Recover what was said, or drop S2.
- `Easy to sync with projects` was originally over-read as "export tracklists to DJ
  software." The participant did not say that. Evidence for S3 is withdrawn; ask what
  "projects" meant before citing that line again.
- "DJ Charles" in the raw notes is an in-joke from the conversation, **not the
  participant's name.** No naming-consent question arises; cite as W01.

---

## 3. Stories

Direction note: the founder is on **Apple Music**; the friends she shares with are on
**Spotify**. All sender-side stories are written Apple Music → Spotify to match the
demo she can actually record.

### J1 — Offline / downloading (evidenced)

---

**S1.** As a student commuting with no signal, I want a playlist I received to be fully
downloaded to my phone before I leave, so that I'm not staring at greyed-out tracks on
the train.

**Acceptance criteria**

- [ ] **Given** a 50-track received playlist and a connected account, **when** I tap
  "Make available offline," **then** all 50 tracks are queued in the native app's
  download manager in one action, with no per-track taps.
- [ ] **Given** a download in progress, **when** I view the playlist, **then** I see
  `n of 50 downloaded` updating at least every 5 seconds.
- [ ] **Given** downloads have finished, **when** I enable airplane mode and press play,
  **then** every track plays with no buffering state.
- [ ] **Negative — Given** 200 MB free and a playlist needing 400 MB, **when** I tap
  "Make available offline," **then** nothing downloads and I am told the shortfall in MB
  before any bytes are written.

**Evidence.** W01 — "Painfully slow and it's hard to download songs"; "Wish there were
easier downloading"; "Better downloading abilities."

---

**S2.** As someone with a full phone, I want to see a playlist's offline size before
downloading, so that I can decide what to delete first.

**Acceptance criteria**

- [ ] **Given** any playlist, **when** I open its detail view, **then** estimated offline
  size in MB and current free space are both shown before I commit.
- [ ] **Given** three downloaded playlists, **when** I open "Offline," **then** they are
  listed largest-first with per-playlist MB and a bulk delete that frees space in one
  confirm.
- [ ] **Negative — Given** the service API will not report bitrate, **when** I open the
  detail view, **then** the estimate is labelled approximate with the assumed bitrate
  named — not silently wrong.

**Evidence.** W01 — "Storage" (thin; this story is only as strong as what is recovered
from that note).

---

### J2 — DJ / event (evidenced)

---

**S3.** As the DJ for a KTP event, I want my set list exported as a file my venue
software reads, so that I'm not retyping 40 songs at the booth.

**Acceptance criteria**

- [ ] **Given** a playlist, **when** I export, **then** I get a CSV with artist, title,
  duration, and BPM/key where the source provides them.
- [ ] **Given** the exported file, **when** I import it into Rekordbox or Serato,
  **then** it loads without hand-editing.
- [ ] **Negative — Given** 12 of 40 tracks have no BPM available, **when** I export,
  **then** those cells are empty and the file header states `28/40 with BPM` — no
  invented values.

**Evidence.** **WITHDRAWN 2026-09-17.** Originally cited W01's "Easy to sync with
projects," read as meaning DJ-software export. The participant never said that, and the
meaning of "projects" was not recovered — see `interview-01.md` §5. The real DJ-adjacent
need was about **transitions between songs** (S11), not tracklist export. This story is
now founder-sourced and demoted to COULD. Re-evidence it or cut it.

---

**S4.** As a DJ at a venue with bad Wi-Fi, I want my set list readable and playable with
no connection, so that dead internet doesn't end the event.

**Acceptance criteria**

- [ ] **Given** a set list marked for an event, **when** the device has no network,
  **then** the full tracklist renders and all tracks play from local storage.
- [ ] **Negative — Given** three tracks failed to download before load-in, **when** I
  open the set list offline, **then** those three are visibly flagged as unplayable, so
  I find out at load-in and not mid-set.

**Evidence.** W01 — DJs at KTP events (raw notes), plus repeated download friction, four
mentions (J1 and J2 intersect here). Note the venue-Wi-Fi scenario is inferred, not
stated: he said downloading is hard, not that it has failed him at an event. Confirm.

---

---

**S11.** As someone who DJs at events, I want a rebuilt playlist to keep the order and
segues the original had, so that the set doesn't stall or jump between tracks the way the
original never did.

**Acceptance criteria**

- [ ] **Given** a source playlist in a deliberate order, **when** it is rebuilt in the
  target service, **then** track order is preserved exactly, including duplicates.
- [ ] **Given** two tracks that segue in the source (continuous mix, no gap), **when**
  the playlist is rebuilt, **then** they remain adjacent and in order.
- [ ] **Negative — Given** a segued pair where the second track is unavailable in the
  target service, **when** the playlist is rebuilt, **then** the break is flagged on the
  surviving track ("next track missing — segue broken"), so the DJ finds out before the
  set, not during it.

**Evidence.** W01 §1a — participant wants to "DJ songs and have them transition better."
**Moderate/weak: this is interviewer recall, not in the written notes.** Confirm in
follow-up, and specifically ask whether he means live mixing or in-app crossfade — the
answer changes whether this story is buildable at all (see WON'T).

---

### J3 — Buy vs. rent (evidenced)

---

**S5.** As a listener who thinks streaming underpays artists, I want a purchase link for
tracks I love, so that I can buy the ones that matter instead of only renting them.

**Acceptance criteria**

- [ ] **Given** any track, **when** I open its row, **then** a buy link to Bandcamp or
  the iTunes Store is present when one exists.
- [ ] **Given** such a link, **when** I follow it, **then** it lands on that exact
  release — not a search page.
- [ ] **Negative — Given** no purchase source exists for a track, **when** I open its
  row, **then** no buy affordance appears at all — never a dead link.

**Evidence.** W01 — "Don't pay artists enough"; "Buy instead of rent music."

---

### Account constraint (evidenced; cuts across everything)

---

**S6.** As someone whose parents pay for the family plan, I want to connect my own
account without any change visible to the plan owner, so that using this never becomes a
conversation with my parents.

**Acceptance criteria**

- [ ] **Given** I am a member of a family plan, **when** I connect, **then**
  authorization completes against my own profile with no notification, email, or setting
  change on the owner's account.
- [ ] **Given** I am connecting, **when** I review requested permissions, **then** only
  playlist read and playlist create are requested, each listed in plain language.
- [ ] **Negative — Given** I disconnect, **when** I check within 60 seconds, **then**
  stored tokens are deleted and playlists we created remain in my library, orphaned but
  intact.

**Evidence.** W01 — "Parents pay for Spotify."

**Status (2026-09-27): out of v1.** Under PRD D1 / ADR 0006 nobody connects an account, so
there's nothing for a plan owner to see. The need behind this story is met by design. The
ACs above apply again only if spike K3 fails and v1 falls back to recipient OAuth.

---

### J5 — The bridge itself (HOLDING PEN — no evidence yet)

These are the product. They cannot enter MUST until W02/W03 land. They are written now
so that those interviews have something concrete to test.

---

**S7.** As someone on Apple Music who made a playlist, I want to send one link that
opens as a playable playlist in my friend's Spotify, so that they hear it instead of
retyping it from a screenshot.

**Acceptance criteria**

- [ ] **Given** a shared US Apple Music playlist link with 25 tracks, and I'm signed in
  (ADR 0019), **when** I tap **Create link**, **then** I get a Crossfade link within 15
  seconds, with progress visible while it builds. (PRD R1)
- [ ] **Given** that link, **when** my friend opens it and taps **Play in Spotify**,
  **then** playback starts within 3 taps of opening the text, and they're never asked to
  log in. (PRD R5)
- [ ] **Given** a 50-track playlist, **when** matching completes, **then** I see
  `Matched 47 of 50` and can read the 3 failures by name before I send. (PRD R3)
- [ ] **Negative — Given** a track has no equivalent in Spotify, **when** the recipient
  views the playlist, **then** it appears greyed with `Not found on Spotify (US)`. It's
  never silently dropped, and never substituted with a different recording as defined by
  PRD R2's matching rules. If Spotify has a near version, the row may offer it as a link
  labelled `Spotify has a different version:` with its real title. It opens in Spotify and
  is never put in the playlist (ADR 0026).

*Changed 2026-09-27:* "connected Apple Music account" became a pasted link, and "connects
Spotify" was removed (ADR 0006). "At least 90% playable" moved to the PRD §8 match
benchmark, because it's a property of the catalog, not a pass/fail on one playlist. The
reason text became `Not found on Spotify (US)`, because v1 can't tell "not on Spotify"
from "not found."

**Evidence.** **W02, moderate** (added 2026-11-29). W02 notes, Q3: "typing the song and
adding it to a playlist can be tedious and time consuming so it steers me away from making a
new playlist"; Q1: "it can sometimes be annoying when my friend wants to send me a playlist
that I like but we dont have a compatable listening platform." Both describe a habit, not one
specific time, and are the interviewer's notes rather than verbatim speech. **W01 points the
other way** ("doesn't mind not being able to work with other music services"). W02's "it would
be convenient" line is a hypothetical and isn't counted. With no W03 (ADR 0033), the evidence
is split one each way, and the reflection says so.
Match-quality risk is logged as CB-01.

---

**S8.** As a recipient, I want to hear the playlist before anything is written to my
library, so that a shared link can't clutter my account.

**Acceptance criteria**

- [ ] **Given** an opened link, **when** it loads, **then** nothing has been created in
  my library, and I'm offered **Play in Spotify** without being asked to log in.
- [ ] **Negative — Given** I play and close the app, **when** I reopen my library,
  **then** no new playlist exists.

**Evidence.** **NONE.** Test in W02 Q3.

*Changed 2026-09-27:* this is now satisfied by design, because Crossfade never has access
to the recipient's account (ADR 0006). "Save to library" left v1. A recipient who wants
to keep the playlist can Follow it in Spotify.

---

**S9.** As a recipient looking at a wrong match, I want to swap in the right recording
myself, so that one bad match doesn't make me distrust the whole playlist.

**Acceptance criteria**

- [ ] **Given** a track matched to a sped-up or karaoke version, **when** I tap it,
  **then** I see up to 5 alternates with duration and album shown to disambiguate.
- [ ] **Given** I pick an alternate, **when** the same track appears in a future
  playlist, **then** my correction is reused.
- [ ] **Negative — Given** zero candidates score above threshold, **when** I tap the
  track, **then** I get a manual search box — not an empty list.

**Evidence.** **NONE**, but adjacent to CB-01 (own logged unknown: catalog mismatch on
remixes, live versions, explicit vs. clean). Test in W02 Q4.

---

**S10.** As a friend group split across services, we want one playlist everyone adds to
from their own app, so that nobody has to switch services to join in.

**Acceptance criteria**

- [ ] **Given** a shared playlist, **when** a Spotify member adds a track, **then** it
  appears for Apple Music members within 120 seconds, attributed to the adder.
- [ ] **Negative — Given** two members add the same song from different services within
  the sync window, **when** sync completes, **then** it appears once, not twice.

**Evidence.** W01, **weak and self-contradicting** — "Nice to do playlists and jams with
other music services" versus "He doesn't mind not being able to work with other music
services." Treat as unevidenced.

---

### Home, Friends, Settings (HOLDING PEN — founder request, no evidence)

Added 2026-10-08. The founder asked for these screens while setting up the stack. They
exist in `src/` as a navigable shell. Recently sent playlists are real, Friends runs on
labelled sample data, and the Account settings are disabled. All three stories need
accounts, which ADR 0006 rules out for v1, so none can leave the holding pen without new
evidence **and** a revised ADR 0006.

---

**S12.** As a sender, I want Home to show the songs I've listened to recently, so that I
can send something I just played without searching for it.

**Acceptance criteria**

- [ ] **Given** I've sent playlists before, **when** I open Home, **then** I see them
  newest first, with `Matched N of M` on each. *(Built: this half needs no account.)*
- [ ] **Given** I've connected Apple Music, **when** I open Home, **then** I see my last
  10 played tracks.
- [ ] **Negative — Given** I haven't connected Apple Music, **when** I open Home,
  **then** the history card explains why it's empty and never shows sample songs as if
  they were mine.

**Evidence.** **NONE.** Listening history needs an Apple Music user token, which is an
account connection (ADR 0006).

---

**S13.** As a sender, I want to find people on Crossfade by username, add them as friends,
and send them a playlist in the app, so that I don't have to text every link.

**Changed 2026-12-02** (ADR 0036), at the founder's request: "I can't send a link for my
friends, it doesn't show us as actual friends, I want to look up people who have used the
app." The first version (friends' libraries and a taste-match percentage) needed recipient
OAuth (ADR 0006) and is dropped; see the note under Evidence. **Built.**

**Acceptance criteria**

- [x] **Given** I'm signed in with a username, **when** I search 2+ letters of a username
  or name, **then** I see matching people (never their email) with Add friend, Requested,
  Accept or Friends. One letter asks for more; no match says people need a username to
  show up. *(F3)*
- [x] **Given** I tap Add friend, **when** they open Friends, **then** they see my request
  and can Accept or Decline; after Accept we're friends on both sides. *(F4, F5)*
- [x] **Given** a friend, **when** I tap Send to a friend on my link and pick them, **then**
  it's in their Playlists on any device, marked `Sent to you by @me`. A link I delete drops
  out of their list. *(F6, F6f)*
- [x] **Given** I have no friends, **when** I open Friends or Send to a friend, **then** I see
  `No friends yet` with my username or a way to find friends, not a blank list. *(F3e)*
  Without a username, Friends asks me to pick one first. *(F2)*
- [x] **Negative — Given** Crossfade's database refuses or can't be reached, **when** I add,
  accept or remove someone, **then** I see `Couldn't reach Crossfade. Nothing changed.` and
  can tap again; if Friends can't load, I get Try again. *(F7f)* Remove asks first. *(F7)*
- [x] **Given** a friend, **when** I tap them, **then** I see their profile, `Friends since
  <date>` with how long, and the playlists they made; tapping one opens its songs, and it
  isn't filed as `Sent to you`. My Friends list says how long for each friend. *(F9, ADR 0037)*
- [x] **Negative — Given** someone who isn't my friend, **when** I open their profile,
  **then** I see it with Add friend but never their playlists (the server doesn't send them).
  An unknown username or a failed load each say so. *(F9b, F9f)*
- Database rules (only friends receive a link or see someone's playlists, only your own link
  can be sent, no direct table reads, no search signed out) are checked against the
  migrations in PGlite, not in the repo's test suite yet.

**Evidence.** **NONE.** Founder request. W02 shared playlists with a friend on another app
but said nothing about finding people inside an app. The dropped taste-match version needed
Crossfade accounts and read access to friends' libraries, i.e. recipient OAuth, which the
5-user dev-mode cap limits (ADR 0006).

---

**S14.** As a sender, I want to sign in with Google and see my account, so that the
links I make are mine and I can sign out on a shared phone.

Revised 2026-11-12 (ADR 0019): Google holds the password, so there's no password to change.
Built as the profile icon (top left) and *Account*. Linking a Spotify or Apple Music
account stays out (ADR 0006).

**Acceptance criteria**

- [ ] **Given** I'm signed out, **when** I tap the profile icon or open Create, **then**
  I see **Sign in with Google**, and Create doesn't show its form.
- [ ] **Given** I signed in with Google, **when** I open *Account*, **then** I see my
  name, email and Google photo, and a **Sign out** button.
- [ ] **Given** I tap **Sign out**, **when** it finishes, **then** this browser is signed
  out even if Crossfade's server can't be reached.
- [ ] **Negative — Given** I cancel at Google, or Supabase refuses the sign-in, **when**
  I come back, **then** I see `Couldn't sign in with Google` and I'm still signed out.

**Evidence.** **NONE.** Founder request, and Workshop 5 (auth). Sender-only, so it fits
v1 without breaking ADR 0006.

---

**S15.** As a sender, I want Home to show new and top songs, each with a way to find it
on Spotify, so that the app feels full and gives me something to send.

**Acceptance criteria**

- [ ] **Given** Apple's public US chart loads, **when** I open Home, **then** I see
  *New this week* (released in the last 14 days), *Top songs* and *Top albums*, each with
  cover art. *(Built 2026-10-08, from the free iTunes RSS feed, no key.)*
- [ ] **Given** a chart song, **when** I tap *Find on Spotify*, **then** Spotify's own
  search opens for that title and artist. No Spotify API is called.
- [ ] **Negative — Given** the chart feed fails or is retired, **when** I open Home,
  **then** those sections say `Couldn't load Apple's chart`, and *Recently added* and
  sending still work.

**Evidence.** **NONE.** Founder request for a fuller Home. A risk to log: discovery
competes with the five-second send, which is the only job the sender has in the PRD.
Keep the paste box first on Home.

---

**S16.** As a sender, I want to search Spotify's catalog and pick songs one by one, so that
I can build a playlist for a friend on Spotify without making it in Apple Music first.

Added 2026-11-05, at the founder's request. *Create → Search songs* already exists in `src/`
as a disabled tab.

**Acceptance criteria**

- [ ] **Given** I've entered the passcode, **when** I search a title or artist, **then** I
  see up to 10 Spotify results, each with title, all artists, album and length, so I can
  tell versions apart.
- [ ] **Given** I've picked songs, **when** I tap **Create link**, **then** the Spotify
  playlist has exactly those recordings, in the order I picked them. No matching step
  runs, so there's no `Not found on Spotify (US)` row.
- [ ] **Negative — Given** a search fails (Spotify error, timeout, or rate limit), **when**
  I search, **then** I see `Couldn't search Spotify. Try again.`, and the songs I'd
  already picked are kept.
- [ ] **Negative — Given** a search finds nothing, **when** results load, **then** I see
  `No songs found for "<query>"`, not an empty list, and nothing is added.

**Evidence.** **NONE.** Founder request. Two risks to log:

- **It's a different job from J5.** J5 is sharing a playlist that already exists. Picking
  songs one by one is the retyping chore Crossfade exists to remove, now done by the
  sender. Test it with the W02/W03 question in §6 before building.
- **It competes with the five-second send,** as S15 does. Paste stays the default on Create.

**Build notes, if it leaves the pen.** The browser never calls Spotify, so search runs in a
passcode-protected server function, not in `src/`. That stops anyone else from using up the
Crossfade account's quota. `searchTrack` in `create-link/spotify.ts` already does the call
with the app keys alone (no Apple key, ADR 0012). Build it only after `create-link` runs
against real Spotify (ADR 0014).

---

**S17.** As someone friends send playlists to, I want the Crossfade links I've opened in
the same list as the ones I made, so that I can find a friend's playlist again without
digging through our messages.

Added 2026-11-12, at the founder's request (ADR 0018). Built as *Playlists → Sent to me*,
saved in this browser only. **Changed 2026-12-02** (ADR 0034): the two tabs are one
*Playlists* list, because the founder found no difference between them.

**Acceptance criteria**

- [x] **Given** I opened a friend's Crossfade link in this browser, **when** I open
  *Playlists*, **then** it's in the list, newest first, marked `Sent to you` (with `by
  @name` when the sender has a username), and tapping it opens its songs. *(P8, P8b)*
- [x] **Given** I opened a link I made myself, **when** I open *Playlists*, **then** it's
  listed once, as mine, with Rename and Delete. *(P8)*
- [x] **Given** I've made no link and opened no friend's link, **when** I open *Playlists*,
  **then** I see `No playlists yet`, not a blank list. *(C2e, P9)*
- [x] **Negative — Given** Crossfade can't load my links, **when** I open *Playlists*,
  **then** I see `Couldn't read your links` with a Try again button, and nothing is
  deleted. *(C2e, P8f)*

**Evidence.** **NONE.** Founder request. The recipient side of J5 is about hearing the
playlist once. Nothing in `docs/research/` says recipients want to come back to it.

---

**S18.** As a sender, I want a username and a profile link, so that I can send people my
profile the way I send them a playlist.

Added 2026-11-12, at the founder's request (ADR 0020).

**Acceptance criteria**

- [ ] **Given** I've just signed in for the first time, **when** I open Account, **then**
  I'm asked for a username before anything else, with my Google name filled in as the
  display name.
- [ ] **Given** I've saved a profile, **when** I tap **Share profile**, **then** I get a
  link `/u/<username>` that anyone can open without signing in, showing my photo, display
  name, username and bio, and never my email.
- [ ] **Given** I edit my profile, **when** I save, **then** the profile link shows the
  change. A new username gives a new link, and the old one shows `No one has that username`.
- [ ] **Negative — Given** the username is taken (in any capitalization), **when** I save,
  **then** I see `That username is taken.` and nothing changes.
- [ ] **Negative — Given** the username isn't 3–20 letters, numbers or `_`, or the bio is
  over 160 characters, **when** I save, **then** I see which field is wrong and nothing
  is saved.
- [ ] **Negative — Given** Crossfade can't reach its database, **when** I save or someone
  opens my profile, **then** they see `Couldn't load this profile` (or `Couldn't save`)
  with Try again, and nothing half-saved.

**Evidence.** **NONE.** Founder request. Moves Crossfade away from the five-second send.
For W02/W03: "Have you ever sent someone your profile on a music app? What happened?"

---

**S19.** As a sender, I want to remove songs from a playlist I've sent, or add songs to it,
so that I can fix it without making a new link.

Added 2026-11-19, at the founder's request. Only the sender edits: friends never sign in
(ADR 0006), and an edit-by-anyone link could be wiped by whoever it's forwarded to.
**Built 2026-11-29** (ADR 0032): Edit songs on the link page, through the `edit-link` function.
Evidence is still NONE: a friend who tried the app asked for it (not an interview), and W02's
Q4 asks for editing from the recipient's side, which this isn't.

**Acceptance criteria**

- [ ] **Given** I open a link I made, **when** I remove a song and confirm, **then** it's gone
  from the Spotify playlist and from my friend's page, and the link's code doesn't change.
- [ ] **Given** I add a song by searching, **when** I pick it, **then** it's added at the end
  of the Spotify playlist and the page.
- [ ] **Negative — Given** Spotify fails during an edit, **when** I save, **then** I see
  `Couldn't change the playlist. Nothing was changed.` and both the page and the playlist are
  as they were.

**Evidence.** **NONE.** Founder request. For W02/W03: "After you've sent someone a playlist,
have you ever wanted to change it? What did you do?"

---

**S20.** As someone opening a Crossfade playlist, I want it to look like a playlist (cover,
who made it, song covers and lengths), so that I trust it's the one my friend meant.

Added 2026-11-19, at the founder's request, from a screenshot of another transfer app's
playlist in Apple Music. **Built** (ADR 0025).

**Acceptance criteria**

- [x] **Given** a link built from an Apple playlist, **when** it opens, **then** I see the
  playlist cover, its name, `Playlist transferred with Crossfade`, `Made by <name> on Apple
  Music`, **Play in Spotify**, and every song with its cover and length.
- [x] **Negative — Given** Apple gives no cover or owner, **when** it opens, **then** a blank
  tile replaces the cover and the `Made by` line is left out. Nothing else changes.

**Evidence.** **NONE.** Founder request. Note: the screenshot shows an existing app already
transfers playlists into Apple Music. That's competition the concept brief should name.

---

**S21.** As someone opening Crossfade for the first time, I want a short welcome that says
what it does, so that I know to paste an Apple Music link before I'm asked to sign in.

Added 2026-12-02, at the founder's request. **Built** (ADR 0035).

**Acceptance criteria**

- [x] **Given** I've never opened Crossfade in this browser and I'm signed out, **when** it
  opens, **then** the logo fades in with what it does, **Sign in with Google** and **Not
  now**. *(W1)*
- [x] **Given** I tapped Not now (or pressed Escape) or signed in, **when** I open it
  again, **then** I go straight to the normal screens. *(W2, W3, W4)*
- [x] **Given** I'm signed in, or I'm a friend opening a link or a profile, **when** the
  page opens, **then** there's no welcome screen. *(W5, W6)*
- [x] **Negative — Given** sign-in fails, **when** I tap Sign in on it, **then** it closes
  and Account says `Couldn't sign in with Google`. *(W4f)* **Given** this browser won't
  store that I saw it, **then** it's skipped, not shown on every open. *(W7f)*

**Evidence.** **NONE.** Founder request. It costs the sender a tap on her first open, which
pulls against the 5-second goal, so it shows once.

**S22.** As someone with a playlist in one music app, I want to pick which app my friend gets
it in (Spotify, Apple Music or YouTube Music), so that it works whichever way round we are.

Added 2026-12-02, at the founder's request. **Built** (ADR 0038; YouTube matching and Play all,
ADR 0039).

**Acceptance criteria**

- [x] **Given** I paste a link or songs on Create, **when** Crossfade recognises it, **then**
  it says where it's from and greys that app out under **Send to**. *(D1)*
- [x] **Given** I copied songs from Spotify, **when** I send them to Apple Music, **then** my
  friend taps each song to open its Apple Music page, and a song Apple doesn't have says
  `Not found on Apple Music (US)`, with no Play in Spotify. *(D3; unit: Spotify songs → Apple Music)*
- [x] **Given** I send a playlist to YouTube Music, **then** the first 25 songs are matched to
  their video under R2's close rule, the rest are labelled YouTube Music searches, the headline
  counts only real matches, and **Play all on YouTube** plays the matched videos in order.
  *(D4; unit: ADR 0039 tests)* **Given** the day's YouTube quota is gone, **then** the link is
  still made, with search buttons. *(unit: Negative quota)*
- [x] **Given** I made a link to Apple Music or YouTube Music, **then** Playlists says where it
  goes, and Edit songs can take songs out but not search Spotify. *(D5, D6)*
- [x] **Negative — Given** I paste a Spotify playlist link, **then** I'm told how to copy its
  songs instead, and nothing is sent. *(D1f)* **Given** the same app is at both ends, or
  YouTube or iTunes fails, **then** I see why and nothing is made. *(D6f; unit: Negative ×3)*

**Evidence.** **NONE.** Founder request. W01 declined the cross-service premise. W02 (a Spotify
user) found retyping a friend's playlist tedious, but the notes don't say which app the friend
was on, so W02 supports the job, not any one direction. Nobody has asked for a new direction.
*(Corrected 2026-12-02: this first said W02 supported Apple → Spotify only, which over-read the
note; `interview-02.md` says not to assume the friend used Apple Music.)*

---

## 4. MoSCoW board

| MUST | SHOULD | COULD | WON'T (+ why not) |
|---|---|---|---|
| S7 — send to playable link *(provisional)* | S9 — fix a bad match | S1 — bulk offline download | Cross-service live "jam" |
| S8 — nothing written to recipient *(provisional; met by design, ADR 0006)* | S11 — preserve order and segues | S2 — size before download | Moving/uploading downloaded audio |
| ~~S6 — own-account connect~~ → out of v1 *(ADR 0006; returns if K3 fails)* | S10 — collaborative playlist | S5 — buy links | Controlling crossfade / transition timing |
| Honest match report *(S7 AC 3 and 4)* | S4 — offline set list | S3 — DJ CSV export *(evidence withdrawn)* | BPM/key on export |
| | | DJ request intake | Android / web parity |
| | | | S12–S22 — Home history, Friends, Account, Discover, Search to build, Friends' links in Playlists, Profiles, Edit a sent playlist, Playlist page, Welcome screen, Other directions *(holding pen, Evidence: NONE)* |

**MUST — "would you delay launch for this?"** Yes to all three. Without S7 there is no
product. Without S8, the first person who opens a link and finds junk in their library
never opens a second. Without the honest match report the product silently lies about
what your friend is hearing, which is worse than the screenshot it replaces.

S6 left MUST on 2026-09-27. W01's family-plan constraint still matters, but under ADR 0006
there's no login for the plan owner to see, so the need is met without building S6.

**SHOULD — "could v1 ship without it and still do the job?"** Yes, painfully. A wrong
match is survivable if S7 AC 4 at least *tells* you. S4 and S11 serve J2, which is
better evidenced than anything in MUST, but it is a different job and belongs in v1.1.
Note that plain order preservation is table stakes and is assumed inside S7; what S11
adds beyond that is the broken-segue warning.

**COULD — "would anyone notice if it never arrived?"** S1 and S2 are the best-evidenced
stories in this backlog and they sit in COULD. That is not an error: they serve J1, which
this product does not do. Say so out loud when presenting — it is the sharpest thing on
the board.

**WON'T — and why, because "not now" is a decision, not a deletion:**

- **Live cross-service jam** — no public API exposes playback position on another
  service. Not a scope cut; not buildable this semester.
- **Moving downloaded audio** — DRM-encrypted and license-bound to the account. This was
  W01's own suggestion and it is the one request that has to be refused.
- **Controlling crossfade / transition timing in the recipient's app** — crossfade is a
  client playback setting the listener toggles in their own app. Neither the Spotify Web
  API nor MusicKit exposes it to a third party. If W01's transition comment turns out to
  mean in-app crossfade rather than live mixing, **S11 is not buildable** and only its
  segue-warning half survives.
- **BPM/key on export** — neither Spotify nor Apple exposes it reliably; S3 ships
  without it rather than not shipping.
- **Android / web parity** — one platform demoed well beats two half-built.

---

## 5. MVP slice

Equal to MUST now that S6 is out, minus the correction flow. The full spec is
`02-prd.md` §4 and §6.

> **Apple Music → Spotify, one direction, one playlist, no logins, honest match report,
> play.**
>
> S7 (one direction only) + S8 (by design) + the match report.

### The screen-record test, shot by shot

1. Founder pastes a shared link to a real 25-track Apple Music playlist into Crossfade.
   A link appears.
2. Link goes to a friend by text — on camera, unstaged.
3. Friend opens it on their phone. No login.
4. Screen reads `Matched 23 of 25`, with the 2 failures named on screen.
5. Friend taps **Play in Spotify**, then play. **Audio comes out of the phone.**
6. Friend closes the app, opens their Spotify library — nothing was added.

Six shots, no narration, no "and then imagine it saves." Step 5 is the whole capstone,
step 4 is what makes it trustworthy, step 6 is what makes it shareable twice.

**Explicitly out of the slice:** reverse direction, any account connection (sender or
recipient), save-to-library, match correction,
collaboration, downloads, DJ export, buy links, remembered corrections.

---

## 6. Open work before this board is trustworthy

1. **Close W01's open questions** (`interview-01.md` §7): was "Titles" Tidal, what did
   "Storage" mean, what were the "projects," and does "transition better" mean live
   mixing or in-app crossfade. The last one decides whether S11 is buildable.
2. **Log SELF-01.** It is legitimate evidence only if it actually happened. Record:
   date, what was received, what you did, how many tracks you typed before stopping,
   what you lost by giving up.
3. ~~**Run W03**~~ **Closed** (ADR 0033): W02 ran 2026-10-10 (logged 2026-11-29) and supports S7
   moderately; W03 was dropped. Kept for reference: the brief was to talk to people who have had a playlist stranded on the wrong
   service. They do not have to want the product. Open with the job, never the app:
   - Tell me about the last time someone sent you music you couldn't just play. What did
     you do next?
   - Walk me through it — did you type them in? How many before you stopped?
   - Did anything get saved to your library that you didn't want? (S8)
   - Has a song ever come through as the wrong version? What did you do? (S9)
   - How many of the people you share music with are on a different service?
   - Have you ever made a playlist *for* someone, song by song? What was it for, and how
     long did it take? (S16)

   Do not ask "would you use an app that bridges playlists?" That returns "yeah, nice,"
   which is exactly what W01 said, and it is worth nothing.
4. **Re-run this board afterward.** If W02 and W03 come back like W01 — polite,
   unbothered, no story about giving up — the honest move is to move the capstone to J1
   or J2, where evidence already exists.
