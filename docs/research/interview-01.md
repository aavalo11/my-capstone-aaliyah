# W01 — Interview 1

| Field | Value |
|---|---|
| **Code** | W01 |
| **Date conducted** | 2026-09-10 |
| **Date transcribed** | 2026-09-17 |
| **Medium** | In person |
| **Participant** | Undergrad; Spotify user via family plan; DJs at KTP events |
| **Naming** | Not named. "DJ Charles" in the raw notes is an in-joke from the conversation, **not the participant's name.** Cite as W01. |
| **Interviewer** | A. Avalo |
| **Round** | 1 of 3 planned (W02, W03 outstanding). *2026-11-29: research closed at two; W03 dropped (ADR 0033).* |

Cited by `docs/backlog.md` in stories S1–S6, S10, S11.

---

## 1. Raw notes — verbatim, unedited

These are the field notes exactly as taken, including typos and fragments. Do not clean
this block up; the interpretation lives in section 2. Anything not traceable to a line
below is not W01 evidence.

```
Thoughts on music
Likes music alot

What app
Spotify

Why spotify
Parents pay for spotify

Anything to change
Made it suck less
Painfully slow and its hard to download song
Better downloading abilities
Don't pay artists enough
Buy instead of rent music

DJ Charles
For ktp events

Music
Easy to sync with projects
Gets the job done

Does he used apple music
Cares more about the music than where he listens
Cheaply stream

Titles
Expensive and too much effort
Janky and not best experience

Being able
Nice to do playlists and jams with other music services
So you dont have to worry about other platforms

Hows many hours a day
41000
2 hours a day
Wish there were easier downloading
Being able to download and have some platform or something for it

Storage


Something i could work on is trying have a better downloading system
He doesn't mind not being able to work with other music services but it could be nice to do
Maybe having downloaded songs and someother app allows you to upload them / sync music apps together to play songs together
```

### 1a. Recalled in conversation, not in the raw notes

Added 2026-09-17 from the interviewer's recall, not from the written notes. Weaker than
section 1 and labelled as such wherever cited:

- Participant wants to **DJ songs and have them transition better** between tracks.

This is the substance behind the "DJ Charles / For ktp events" and "Easy to sync with
projects" fragments. It is about **transitions between songs**, not about exporting
tracklists to DJ software.

---

## 2. What was raised, and how often

Unprompted mentions, counted from the raw notes in section 1:

| Theme | Mentions | Lines |
|---|---|---|
| Downloading friction / offline | **4** | "hard to download song"; "Better downloading abilities"; "Wish there were easier downloading"; "better downloading system" |
| Cost / cheap streaming | 3 | "Parents pay for spotify"; "Cheaply stream"; "Expensive and too much effort" |
| Cross-service playlists | 2 (contradictory) | "Nice to do playlists and jams with other music services"; "doesn't mind not being able to work with other music services" |
| Artist compensation | 2 | "Don't pay artists enough"; "Buy instead of rent music" |
| DJing / events / transitions | 2 + recall | "DJ Charles / For ktp events"; "Easy to sync with projects"; plus §1a on transitions |
| Platform indifference | 1 | "Cares more about the music than where he listens" |

Downloading is the strongest signal in this interview by a wide margin. It was raised
four separate times without being asked about, and the participant volunteered it as the
thing worth building: *"Something i could work on is trying have a better downloading
system."*

## 3. Claims extracted, and where they land

| Claim | Quote | Strength | Feeds |
|---|---|---|---|
| Downloading is slow and effortful | "Painfully slow and its hard to download song" | Strong | S1 |
| Wants bulk/easier download | "Wish there were easier downloading" | Strong | S1 |
| Storage is a concern | "Storage" — **bare word, no claim attached** | Very weak | S2 |
| DJs campus events | "DJ Charles / For ktp events" | Moderate | S4 |
| Wants better transitions between songs | §1a, interviewer recall | Moderate (recall) | S11 |
| Needs tracks usable in other tools | "Easy to sync with projects" | **Ambiguous — see §5** | — |
| Streaming underpays artists | "Don't pay artists enough" | Moderate | S5 |
| Prefers ownership to rental | "Buy instead of rent music" | Moderate | S5 |
| Does not own his subscription | "Parents pay for spotify" | Strong | S6 |
| Cross-service is nice, not needed | "Nice to do playlists and jams…" / "doesn't mind not being able to" | Self-cancelling | S10 (unevidenced) |

## 4. The finding that matters

**This participant declined the premise of the capstone.** Asked about working across
music services, he said it would be "nice," then said plainly that he *"doesn't mind not
being able to work with other music services."* He also said he *"cares more about the
music than where he listens,"* i.e. platform identity is not a thing he feels friction
about.

Consequences, reflected in `docs/backlog.md`:

- **J5 (send a playlist across services) has zero support from W01.** The bridge stories
  S7–S9 sit in a holding pen and are marked provisional in MUST.
- **S10 (collaborative cross-service playlist) is treated as unevidenced**, despite the
  "nice to" quote, because the same participant contradicted it in the same interview.
- **S1/S2 are the best-evidenced stories in the backlog and sit in COULD**, because they
  serve a job the current product does not do.

This is one interview with one person who is not the target user for cross-service
sharing. It is not sufficient to kill or confirm the capstone. W02 and W03 must be run
with people who have actually had a playlist stranded on the wrong service.

## 5. Do not cite — transcription gaps

- **`41000`** — appears under "Hows many hours a day," immediately before "2 hours a
  day." Garbled and unreconstructable. **Do not cite this number anywhere.** Usable
  figure from that exchange is **2 hours/day**.
- **`Titles`** — almost certainly **Tidal**, given the adjacent "Expensive and too much
  effort" and "Janky and not best experience." Confirm with the participant before
  quoting; if unconfirmed, do not attribute those two complaints to any named service.
- **`Storage`** — recorded as a bare word with nothing after it. Whatever was said is
  lost. S2 rests on this and should be dropped or re-evidenced.
- **`Easy to sync with projects`** — meaning not recovered. Originally over-read as
  "export tracklists to DJ software," which the participant did not say. Per §1a the
  DJ-adjacent need was about **transitions**, so this line is now cited for nothing.
  Ask what "projects" meant.
- **`Being able`** — orphaned fragment, start of a question that wasn't finished.
- **Speaker attribution** is inconsistent (some lines first person, some third). Where a
  line's speaker is ambiguous, it is not cited in the backlog.

## 6. The one request that must be refused

*"Maybe having downloaded songs and someother app allows you to upload them / sync music
apps together to play songs together"*

Downloaded Spotify and Apple Music files are DRM-encrypted and licensed to the account,
not the listener. Audio cannot be moved between services, by this product or any other.
This is in the backlog's WON'T column with that reason. Worth noting that the
participant's own best idea is the one thing that is legally unbuildable — a useful thing
to say out loud when presenting.

## 7. Follow-ups for this participant

1. Was "Titles" Tidal?
2. What did you mean by "Storage"?
3. What were the "projects" you sync music with?
4. When you say transitions — are you mixing live, or do you mean crossfade in the app?
5. When downloading fails you — where are you, and what were you about to do?
