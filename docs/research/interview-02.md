# W02 — Interview 2

| Field | Value |
|---|---|
| **Code** | W02 |
| **Date conducted** | 2026-10-10 |
| **Date transcribed** | 2026-11-29 (logged late; the notes sat outside the repo until now) |
| **Medium** | In person |
| **Participant** | Spotify user; Television, Radio and Film major. Not named. |
| **Knew Crossfade?** | No. The participant hadn't heard of Crossfade when answering. |
| **Questions asked** | The interviewer's own rough questions. Their exact wording wasn't recorded. `interview-guide.md` was written later (2026-11-29), so none of its questions were asked as written. |
| **Interviewer** | A. Avalo |
| **Round** | 2 of 2 (W03 dropped 2026-11-29, ADR 0033) |

**Why this participant fits.** They use Spotify, so they're on the receiving end of the job
Crossfade targets: a friend on Apple Music sends a playlist they can't just play.

---

## 1. Raw notes — as given, unedited

The interviewer's rough notes, exactly as handed over on 2026-11-29. Not confirmed to be the
participant's word-for-word speech: they may be the interviewer's paraphrase. Quote them as
"W02 notes", not as verbatim speech. Never clean this block up; anything not traceable to a
line here is not W02 evidence.

```
Q1: it can sometimes be annoying when my friend wants to send me a playlist that I like but we dont have a compatable listening platform
Q2: it would be convenient to have my friend send me the link so I can open it on the app I want.
Q3: Trying to go back and forth, looking at my friends playlist and then typing the song and adding it to a playlist can be tedious and time consuming so it steers me away from making a new playlist
Q4: being able to edit the playlist would be helpful if there are songs that I dont like as much but still have the general playlist of everything
```

### 1a. The closest guide question for each note

For comparison only. These are **not** the questions that were asked (see the header): they
show which part of the job each answer speaks to.

| Note | Closest question in `interview-guide.md` §3 |
|---|---|
| Q1 | **1.** "Tell me about the last time someone sent you music you couldn't just play. What did you do next?" |
| Q2 | **9.** (hypothetical, not evidence) "If a friend on another app sent you a link that opened as a playlist you could play right away, what would you do with it?" |
| Q3 | **2.** "Walk me through it. Did you type the songs in? How many before you stopped?" |
| Q4 | **7.** "After you've sent someone a playlist, have you ever wanted to change it?" Asked from the other side: the participant is the one **receiving** the playlist. |

## 2. What was raised

- Friends send playlists they'd like, but on a different service: "can sometimes be annoying".
- Rebuilding a friend's playlist by hand ("looking at my friends playlist and then typing the
  song") is "tedious and time consuming", and it stops them making the playlist at all.
- A link that opens on their own app "would be convenient" (hypothetical).
- They'd like to drop songs they don't like from a received playlist and keep the rest
  (hypothetical).

## 3. Claims extracted, and where they land

| # | From the notes (§1) | Story | Supports or contradicts? | Weight |
|---|---|---|---|---|
| 1 | Q3: "typing the song and adding it to a playlist can be tedious and time consuming so it steers me away from making a new playlist" | **S7** | **Supports.** The retyping chore Crossfade replaces, and its cost: they give up on the playlist. | **Moderate.** Describes a habit, not one specific time; no number of songs. The strongest W02 line. |
| 2 | Q1: "it can sometimes be annoying when my friend wants to send me a playlist that I like but we dont have a compatable listening platform" | **S7** | **Supports.** The mismatch happens to them, and it bothers them. | **Moderate–weak.** General ("can sometimes be"); doesn't say what they did next. |
| 3 | Q2: "it would be convenient to have my friend send me the link so I can open it on the app I want" | S7 | **Not counted.** A hypothetical about a product, the kind W01 also gave. They didn't know Crossfade, so it isn't a reaction to a pitch, but it's still "would". | None. |
| 4 | Q4: "being able to edit the playlist would be helpful if there are songs that I dont like as much but still have the general playlist of everything" | **New: the recipient trims a received playlist.** Not S19 (the sender edits). | Neither: it's a different need. Conflicts with ADR 0006 (recipients never log in) if Crossfade did the editing. | **Weak.** Hypothetical ("would be helpful"). |

**Compared with W01.** W01 declined the premise ("doesn't mind not being able to work with
other music services"). W02 is the first participant to say the cross-service gap bothers
them and costs them something (claims 1–2). One interview each way, and no W03 (ADR 0033), so
the evidence for S7 stays split.

## 4. Do not cite

- **That these are verbatim quotes.** They're the interviewer's notes; cite as "W02 notes".
- **How often it happens.** "Sometimes" is all the notes say. No frequency.
- **Which service the friend uses.** The notes don't say it's Apple Music; don't assume it.
- **That the participant would use Crossfade.** Q2 is a hypothetical; nobody was shown the app.
- **Anything about matching quality, wrong versions or unwanted saves** (S8, S9). Not raised.

## 5. Follow-ups for this participant

- "The last time a friend sent you a playlist you couldn't open, what was it, and what did you
  do?" (turns claims 1–2 into a specific story)
- "When you did type songs in, how many before you stopped?" (a number for S7)
- "What app was your friend on?"
- "When there are songs you don't like in a playlist, what do you do now: skip them, or copy
  the playlist and remove them?" (tells whether claim 4 is a real habit)
