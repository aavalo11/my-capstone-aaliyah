# Interview guide

> **2026-11-29: W03 was dropped (ADR 0033); research closed at W01 and W02.** This guide stays as
> the method for any interview run later. W02 had already happened (2026-10-10, with the
> interviewer's own questions) before it was written.

**What this is for.** W01 (`interview-01.md`) is the only interview so far, and it **declined
the cross-service premise**: "nice", but "doesn't mind not being able to work with other music
services." Every story in the product (S7, S8, S9, S16, S18, S19) is `Evidence: NONE` until
W02 and W03 land (`docs/backlog.md` §2, §6). These two interviews decide whether Crossfade's
job is real.

**The rule that matters most:** ask about **what happened**, never about **the app**.
"Would you use an app that…" gets "yeah, nice", which is exactly what W01 said and is worth
nothing. A story about the last time it happened is worth everything.

---

## 1. Who to talk to

Someone who **has had music stuck on the wrong service**: a friend sent them a playlist or
song they couldn't just play, or they sent one that someone else couldn't. They don't have
to want the product. They must not be someone who's already seen Crossfade.

**One-line screener** (ask before you book them):

> "Has anyone ever sent you a playlist or a song on a different music app than the one you
> use? Or have you sent one that way?"

- **Yes, with a specific time they can name** → interview them.
- **"I guess, maybe?"** → find someone else. No story means no evidence.
- **Avoid:** the friend who tested the app (their feedback is useful, but log it separately
  as a field note, section 6), your roommate who heard you pitch it, W01 again.

W02 and W03 should be **two different people** who don't know each other's answers.

## 2. Before you start (1 minute)

Say this, roughly:

> "I'm doing a class project about how people share music. There are no right answers, I'm
> not selling anything, and I'm not going to use your name. I'll take notes while you talk.
> Is that OK? It'll take about 15 minutes."

- Use a code (W02, W03), never their name, in the notes. Like W01, note **what they use**
  and **one fact about them** (e.g. "Apple Music via student plan; makes playlists for
  road trips").
- **Don't mention Crossfade, Spotify links, or "an app that converts playlists"** until the
  very end (section 4, last question), if at all.

## 3. The questions (about 15 minutes)

Write their words **as close to verbatim as you can**, typos and fragments included. Don't
summarize while they talk. The tag after each question is the story it's evidence for.

### Open with the job

1. **"Tell me about the last time someone sent you music you couldn't just play. What did
   you do next?"** *(S7, the premise)*
   - Probe: "When was that?" "Who sent it?" "What app were they on, and what were you on?"
   - **Listen for:** a specific time, and what they *did* (gave up, typed it in, asked for a
     screenshot, found it themselves, ignored it).

2. **"Walk me through it. Did you type the songs in? How many before you stopped?"** *(S7)*
   - Probe: "How long did that take?" "What did you lose by stopping?"
   - **Listen for:** a number. "I did three and gave up" is gold. "I'd probably just…" is a
     guess, not a story; ask "what did you actually do that time?"

3. **"How many of the people you share music with are on a different app than you?"**
   *(S7, is there a market)*
   - Probe: "Who? How often do you send each other music?"

### The things Crossfade promises

4. **"Has a song ever come through as the wrong version: a live one, sped up, the clean or
   explicit one? What did you do?"** *(S9, ADR 0026 matching rules)*

5. **"Has anything ever been saved to your library that you didn't want, from someone
   sharing music with you?"** *(S8, nothing written to the recipient)*

6. **"Have you ever made a playlist *for* someone, song by song? What was it for, and how
   long did it take?"** *(S16)*

7. **"After you've sent someone a playlist, have you ever wanted to change it? What did you
   do?"** *(S19, editing after it's sent)*

### Close

8. **"Is there anything about sharing music with people on other apps that I should have
   asked about?"** *(anything new)*

9. *(Optional, last, only if time)* Show nothing; just ask: **"If a friend on another app
   sent you a link that opened as a playlist you could play right away, what would you do
   with it?"** Write their answer, but **don't count it as evidence for S7**: it's the
   hypothetical W01 warned about. It's only useful if they describe a real person they'd
   send to.

### Never ask

- "Would you use an app that…?" / "Would that be useful?" / "How much would you pay?"
- Anything that names the answer: "Isn't it annoying when…?"
- Leading follow-ups: if they say "it's fine", **don't** argue. "It's fine" is a finding.

## 4. Right after (within the day)

Write it up in a new `interview-NN.md` in W01's and W02's shape:

1. **Raw notes, verbatim.** Paste them exactly as taken. Never clean this block up later;
   anything not traceable to it isn't evidence (that's how S3 lost its evidence, ADR 0004).
2. **What was raised.** One line per topic.
3. **Claims → stories.** For each claim, the **exact quote** and the story it supports or
   **contradicts**. Contradicting evidence goes in too.
4. **Do not cite.** Anything you're not sure you heard right.
5. **Follow-ups.** What you'd ask them next time.

**Don't over-read** (CLAUDE.md). If a note is ambiguous, mark it "do not cite" rather than
guessing what they meant.

## 5. What the answers decide

After W03, re-run the backlog board (`docs/backlog.md` §6 step 4):

| If W02 and W03… | Then |
|---|---|
| Each tell a **specific story** of music they couldn't play and what it cost them | S7 gets real evidence; quote them in the backlog and PRD. The capstone's premise holds. |
| Say it happens but they **just find the song themselves** in seconds | The pain is small. Say so in the reflection; Crossfade is a convenience, not a fix. |
| Come back **like W01**: polite, unbothered, no story of giving up | The honest move (backlog §6) is to say the premise isn't supported, and name J1 or J2 (where W01's evidence is) as where it would go next. Say this in the final reflection; it's a legitimate finding. |

Either way, update `docs/backlog.md` §2 (the evidence ledger): W02 and W03 from **Not run** to
**Run, <date>**, and each story's **Evidence** line with the quote, or leave it `NONE`.

## 6. The friend who tested the app

Their feedback (they could search songs, then wanted to edit the playlist after sending it)
is a **field note, not an interview**: they'd seen the app, so it can't speak to the job.
Write it down in their words, with the date, in a separate `field-note-01.md`. It can support S19's *wording*, but
not S7's premise.
