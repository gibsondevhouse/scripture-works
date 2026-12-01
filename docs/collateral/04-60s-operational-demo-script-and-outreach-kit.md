# scripture.works — 60-Second Demo Script & Outreach Kit

**For:** the Scripture Workspace Drive folder `04 - Pitch & Outreach`
**Written:** 2026-11-30

---

## Part 1. The 60-second demo

**Setup before recording**
- Desktop browser at 1440×900, signed in to a demo account with one active plan that is a few chapters behind, and the notes unlocked.
- A Gemini key added in Settings (`⌘,`) for the last shot. Without one, end on the Echoes shot.
- Sidebar folded, Read mode, text size at the default.

`npm run demo:record` records the first three shots (0:00–0:38) automatically as a video in `demo-output/`. The last two need the signed-in demo account and a real key, so they are recorded by hand.

| Time | Shot | What to do | What the viewer sees |
| :--- | :--- | :--- | :--- |
| 0:00–0:12 | **Read, then study** | Open Genesis 1. Press the **Study** button. Add KJV beside BSB. Toggle the Hebrew vowel points off and on. Scroll. | Running text becomes aligned columns: BSB, KJV, Hebrew. The points vanish and return. Verses stay level while scrolling. |
| 0:12–0:24 | **Jump and compare** | Press `⌘K`, type `isa 40:3`, press Enter. Press `D`. | The palette jumps to the verse. The side panel stacks six translations with the differing words marked. |
| 0:24–0:38 | **Scripture Echoes** | Press `E`, then **Open the Echo map**. Hover Matthew 3:3. Switch to **Chronological**. Switch to **Family tree**. Press **Re-root** on Matthew 3:3. | Isaiah 40:3 on a 66-book timeline with arcs to Malachi and the four Gospels in four lanes. Then a tree of cards that re-centres on Matthew 3:3. |
| 0:38–0:50 | **Plan and track** | Open **Plans**, open the active plan, press **Rebalance**. Back in the reader press `S` then `3`, `P` then `1`, and add the tag `covenant`. | The backlog spreads forward with no red marks. The verse becomes Studying, Urgent, `#covenant`. |
| 0:50–1:00 | **Ask, with your own key** | In the side panel switch to **Ask Gemini**. Press **Why do these translations differ?** Hover a gold reference. Press **Save insight to passage notes**. | An answer streams in, citing verses as gold pills. A pill previews the verse from the library. The answer lands in the note. |

**Closing card (2 seconds):** `scripture.works` — *A quiet workspace for deep Bible study.*

**Voice-over, if used (about 110 words)**
> This is scripture.works. Read in clean running text, or open Study and set translations beside the Hebrew and Greek, verse for verse. Jump anywhere from the keyboard. Compare a verse word for word. Then trace it: every passage that quotes, alludes to or fulfils it, across all sixty-six books, as a timeline or a family tree. Keep a reading plan that never scolds you, and notes that are encrypted before they leave your browser. If you want an assistant, bring your own Gemini key; it stays with you, and every answer cites verses you can check. No ads. No tracking. No account needed to read.

**Where the script differs from the original show flow**
- `E` opens the Echoes list in the side panel; the map is one more press (**Open the Echo map**).
- The comparison shot uses KJV as the second column; any of the six English texts works.
- The Gemini shot needs the presenter's own key. Do not record it against a stand-in.

---

## Part 2. Announcement copy

### One line
scripture.works: a quiet workspace for reading and studying the Bible, with no ads, no tracking, and notes only you can read.

### Short (for a post)
I built scripture.works, a quiet place to read and study the Bible.

- Six English translations beside the Hebrew and Greek, verse for verse
- Any verse traced through the passages that quote or fulfil it, across all 66 books
- Reading plans that rebalance instead of scolding
- Notes encrypted in your browser: the site cannot read them
- No ads, no analytics, no account needed to read
- AI only if you bring your own Gemini key, and every answer cites verses you can check

https://scripture.works

### Longer (for a launch note or email)
**scripture.works is open.**

Most Bible apps are loud. They want a streak, a subscription, a notification. I wanted the opposite: a workspace that stays out of the way and treats the text with care.

**Read and study.** Open any chapter in clean running text. Switch to Study and set up to three English translations beside the Hebrew or Greek, aligned verse by verse. Pick a verse and see where six translations differ, word by word.

**Trace a verse.** Scripture Echoes shows every passage that quotes, alludes to, parallels or fulfils a verse, on a timeline of all 66 books or as a family tree you can re-root. Cross-references come from OpenBible.info (CC BY).

**Plan without guilt.** Choose a reading plan or build one. Fall behind and one press spreads the backlog forward.

**Write privately.** Notes, tags and plan titles are encrypted in your browser with a passphrase only you know. The site stores what it cannot read. There is no reset: if you lose the passphrase and the recovery code, the notes are gone, by design.

**No tracking.** Your browser talks to scripture.works and nothing else. No analytics, no ads, no outside fonts.

**AI, only if you want it.** Add your own Google Gemini key and ask about the passage in front of you. The key stays in your browser. Each answer is grounded in the texts on screen and cites verses you can open and check. Without a key, nothing is missing.

Reading needs no account. Sign in only to keep plans and notes.

https://scripture.works

### Facts for anyone writing about it
- Texts: BSB, WEB, KJV, ASV, Darby, YLT; Hebrew (Westminster Leningrad Codex); Greek (Textus Receptus). All public domain; the KJV is under Crown patent in the United Kingdom.
- 142,401 cross-references, from OpenBible.info (CC BY).
- Built with SvelteKit and PostgreSQL. Notes use AES-GCM encryption in the browser.
- Made by one person.

### Things not to claim
- "Works offline." It needs a connection; it needs no AI key.
- "All ten translations." Eight are shown in v1.
- Anything about accuracy of AI answers. Say they are grounded and checkable.
