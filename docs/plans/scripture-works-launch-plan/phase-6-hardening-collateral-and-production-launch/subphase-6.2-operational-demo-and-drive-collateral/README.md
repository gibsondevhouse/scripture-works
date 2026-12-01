# Subphase 6.2: 60-Second Operational Demo Capture & Google Drive Collateral Population

**Phase:** Phase 6 — Verification, Demo Collateral & Production Launch  
**Status:** Documents written and uploaded to Drive (2026-12-01); the hand-recorded demo shots wait on the PM. See Build Notes at the end.  
**Prerequisites:** Subphase 6.1  
**Unlocks:** Subphase 6.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
In your **Scripture Workspace** Google Drive folder, folders `02 - Architecture & Data` and `03 - UI & Design` hold the core technical and design blueprints, while two folders are currently empty and waiting for launch materials:
- **`01 - Product & Strategy`**
- **`04 - Pitch & Outreach`**

At the same time, Section 7 (Phase 4) of the *v1 Product & Data Architecture* document explicitly requires a **60-second operational demo** showcasing side-by-side comparison across `BSB vs. KJV vs. YLT vs. WLC/TR`, the `⌘K` jumper, stacked verse diffs, Scripture Echoes, and grounded Gemini divergence analysis.

This subphase prepares and delivers those launch assets:
1. **The 60-Second Operational Demo Script & Recording Walkthrough:** A second-by-second script (and automated browser demo sequence) walking through Genesis 1:1, Isaiah 40:3 → Matthew 3:3, and John 1:1 / John 3:16 across English, Hebrew, and Greek.
2. **Populating `01 - Product & Strategy` in Google Drive:**
   - *v1 Launch Roadmap & Operational Runbook*
   - *Product Positioning & Licensing FAQ (Safe 10-File Corpus & Offline-First Architecture)*
3. **Populating `04 - Pitch & Outreach` in Google Drive:**
   - *60-Second Operational Demo Script & Show Flow*
   - *Launch Announcement & Press/Social Copy Kit*

### What You Will See When It Is Done
- Local master copies of the strategy and outreach documents in `docs/collateral/` and uploaded into your Google Drive folders `01 - Product & Strategy` (`1VjQfownwhpA7_ulgR6mBtc4iLNdg0eoO`) and `04 - Pitch & Outreach` (`1ZJkj2hkIgq2XcS4sl3alQyUx7_fMXpRg`) upon your approval.

### PM Acceptance & Sign-Off Checklist
- [ ] Review the 60-Second Operational Demo script: confirm it demonstrates `⌘K` quick jumping, 3-pane synchronized comparison (`BSB | YLT | Hebrew WLC`), the *niqqud* vowel toggle, Stacked Verse Diff (`⇄ Diff`), Zero-Guilt Rebalancing, the Echoes Gantt/Family-Tree view on Isaiah 40:3, and the Gemini BYOK translation divergence prompt.
- [ ] Check the Google Drive **Scripture Workspace** folder: confirm `01 - Product & Strategy` and `04 - Pitch & Outreach` contain the finalized launch documents.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 Product & Data Architecture (Safe Corpus)` — Section 7 (*Phase 4: Scoped AI & Demonstration*):
  - *"Record 60-second operational demo (BSB vs. KJV vs. YLT vs. WLC/TR)."*
- **Google Drive Target Folders (`Scripture Workspace` · `1SRXpiMo5TryPyNPcIklJgtEzRBeYmh1P`):**
  - `01 - Product & Strategy`: Folder ID `1VjQfownwhpA7_ulgR6mBtc4iLNdg0eoO`
  - `04 - Pitch & Outreach`: Folder ID `1ZJkj2hkIgq2XcS4sl3alQyUx7_fMXpRg`

### Target Files to Create
- `docs/collateral/01-product-strategy-and-launch-runbook.md`
- `docs/collateral/04-60s-operational-demo-script-and-outreach-kit.md`

### Technical Implementation Details
1. **60-Second Operational Demo Sequence (`04-60s-operational-demo-script-and-outreach-kit.md`):**
   - **0:00–0:12 (The Silent Frame & Multi-Pane Sync):** Open `Genesis 1:1` in 3-pane mode (`BSB | KJV | Hebrew · WLC`). Toggle `.hide-niqqud` live and scroll to show locked verse alignment.
   - **0:12–0:24 (`⌘K` & Stacked Word Diffs):** Hit `⌘K`, type `isa 40:3`, press `Enter`. Press `D` (`⇄ Diff`) to reveal the Stacked Verse Diff across BSB, KJV, ASV, YLT, and DARBY with amber lexical variation highlights.
   - **0:24–0:38 (Scripture Echoes — Gantt & Family-Tree):** Press `E` (`☍ Trace Echoes`) on Isaiah 40:3. Show the 4-swimlane Gantt Timeline linking Isaiah 40:3 to Malachi 3:1 and the four Gospels (Matthew 3:3, Mark 1:3, Luke 3:4, John 1:23), then flip to the Family-Tree Graph and re-root on Matthew 3:3.
   - **0:38–0:50 (Zero-Guilt Reading Plan & Linear Study Queue):** Click `Today` in the Left Rail, click `[ Rebalance Plan ]` on a 4-chapter backlog, then press `S` / `P` to tag a passage `● Studying` + `! Urgent` with `#covenant`.
   - **0:50–1:00 (Scoped BYOK Gemini Exegesis):** Click `✦ Why do these translations differ?` in the Right Drawer, hover over a streamed gold citation pill to preview the verse, and click `[ ✦ Save Insight to Passage Notes ]`.
2. **Google Drive Upload (with User Confirmation per `gdrive` Skill Rules):**
   - Remember: `gdrive mutate upload` is a mutation command; always confirm with the user before executing `gdrive mutate upload` to folders `1VjQfownwhpA7_ulgR6mBtc4iLNdg0eoO` and `1ZJkj2hkIgq2XcS4sl3alQyUx7_fMXpRg`.

### Guardrails & Non-Negotiables
- Never run `gdrive mutate` commands without explicit user confirmation. Draft all collateral locally in `docs/collateral/` first.

### Agent Verification Commands (DoD)
```bash
ls -lh /Users/gibdevlite/Desktop/scripture-works/docs/collateral/
```

---

## 3. Build Notes (2026-11-30)

**Written**
- `docs/collateral/01-product-strategy-and-launch-runbook.md`: what the product is and promises, the texts and their licences, the launch runbook (owner-only steps, cutover sequence, release gates, what to do if something goes wrong) and the open decisions.
- `docs/collateral/04-60s-operational-demo-script-and-outreach-kit.md`: the five-shot demo script with setup and voice-over, announcement copy in three lengths, facts for writers, and claims to avoid.

**Recorded**
- `npm run demo:record` records the first three shots (read and study, jump and compare, Scripture Echoes; about 35 seconds) on the real library, signed out, to `demo-output/…/video.webm`. The folder is not committed.

**Where this differs from the spec above**
- The two documents are split by Drive folder; the positioning and licensing FAQ is Parts 1 and 2 of the first.
- The last two shots (plan rebalance and tagging; Gemini) are not in the automatic recording. They need a signed-in demo account with a backlog and a real Gemini key, and a Gemini answer must not be recorded against a stand-in.
- The script follows the product as built: `E` opens the Echoes list, and the map is one more press.

**Uploaded to Drive (2026-12-01, with the PM's approval)**
- `01 - Product & Strategy`: [scripture.works — Product Strategy & Launch Runbook](https://docs.google.com/document/d/1HalgFd3XRAEXV2darCe6mBE-LC6RiCtdsd58O9cO-Vo/edit)
- `04 - Pitch & Outreach`: [scripture.works — 60-Second Demo Script & Outreach Kit](https://docs.google.com/document/d/1Qaus96xBnyYLP-Kuv9kJa_TSrq58XVePuOkxDS6GtRY/edit)
- Both are private Google Docs, converted from the Markdown in `docs/collateral/`, which stays the master copy.

**Waiting on the PM**
- Recording the last two shots, and the final cut.
