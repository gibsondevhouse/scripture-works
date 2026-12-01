# Subphase 3.2: Plan Dashboard, Hero Progress Strip, Today's Queue & 66-Book Matrix

**Phase:** Phase 3 — Cover-to-Cover Reading Plans & Linear-Style Study Tracker  
**Status:** Done — Diverged (2026-11-30). Replaced by the Plans library (`PlansWorkspace`, `YourPlans`, `PlanView`, `Discover`, `TemplatePage`) on the database. A chapter is marked read from the reader's end-of-chapter button or `C`/`M` once its end is reached; the toast reads `[Book Chapter] marked read · Next: [Next Chapter]`. Book progress rings in `BookRail.svelte` stand in for the 66-book matrix in the reader. The 14-day pace and projected-finish forecast described below is not built.  
**Prerequisites:** Subphase 3.1  
**Unlocks:** Subphase 3.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Once a user starts a reading plan, they need a calm, high-clarity dashboard that shows where they stand and what to read today. This subphase builds the three core visual components of the Reading Plans screen:
1. **The Hero Progress Strip:**
   - Shows the overall completion percentage in large, crisp numbers (e.g., `28.7%`).
   - Breaks progress down by Testament (`OT: 210 / 929` | `NT: 132 / 260`).
   - Calculates a **Velocity & Projected Finish Forecast** based on the reader's actual 14-day rolling average speed (e.g., *"Projected Finish: Nov 14, 2027 at current pace of 3.4 ch/day"*).
2. **Today's Reading Queue & Auto-Completion:**
   - Displays today's assigned chapters as clean, clickable rows with estimated reading time:
     `[○] Genesis 12–14 · 3 chapters · ~11 min est · [ Read Now → ]`
   - Clicking **Read Now →** opens the Bible Reader at Genesis 12. When the reader reaches the end of an assigned chapter (or presses `C`), the app automatically marks that chapter complete and displays a quiet confirmation toast at the bottom:
     `Genesis 14 marked complete · Next: Genesis 15 →`
3. **The 66-Book Cover-to-Cover Matrix:**
   - A visual grid displaying all 66 books grouped by their biblical category (*Law*, *History*, *Wisdom*, *Major Prophets*, *Minor Prophets*, *Gospels*, *Church History*, *Epistles*, *Apocalypse*).
   - Every book tile has a 10-segment micro progress bar and percentage (`[ GEN ■■■■■■■■□□ 80% ]`), and clicking any book tile lets you see or jump to its chapters.

### What You Will See When It Is Done
- Clicking **Today** or **Reading Plans** in the Left Rail opens the Plan Dashboard with the Hero Progress Strip at the top, Today's Reading Queue in the middle, and the 66-Book Cover-to-Cover Matrix below.

### PM Acceptance & Sign-Off Checklist
- [ ] Open the Plan Dashboard: confirm the Hero Progress Strip displays overall `%`, OT and NT chapter counts, and the 14-day velocity forecast.
- [ ] Click `[ Read Now → ]` on an item in Today's Reading Queue: confirm it opens the Reader directly to that chapter.
- [ ] Press `C` (or click `✓ Mark Read` on the final verse of the chapter): confirm the subtle toast banner (`[Book Chapter] marked complete · Next: [Next Chapter] →`) appears and the 66-Book Matrix percentage updates immediately.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 UI/UX Specification (Solo Bible Workspace)` — Section 4 (*Plan Dashboard UX Components*):
  - **1. Hero Progress Strip:**
    - Overall Percentage Complete: Large tabular numeral display (e.g., `28.7%`).
    - Segmented Track: Visual breakdown by major canon sections (`OT: 210/929` | `NT: 132/260`).
    - Velocity & Estimate: Dynamic completion forecast based on 14-day rolling average reading speed (e.g., *"Projected Finish: Nov 14, 2025 at current pace of 3.4 ch/day"*).
  - **2. Today's Reading Queue:**
    - Format: `[○] Genesis 12–14  ·  3 chapters  ·  ~11 min est  ·  [ Read Now → ]`
    - Toast on completion: `Genesis 14 marked complete · Next: Genesis 15 →`
  - **3. 66-Book Cover-to-Cover Matrix:**
    - Grouped structurally by canonical category: `Law`, `History`, `Wisdom`, `Major Prophets`, `Minor Prophets`, `Gospels`, `Church History`, `Epistles`, `Apocalypse` (plus optional `Apocrypha`).
    - Node visual: `[ GEN ■■■■■■■■□□ 80% ]`

### Target Files to Create / Modify
- `src/routes/api/plans/[planId]/toggle-chapter/+server.ts` (marks a chapter completed/uncompleted in `reading_plan_items` and syncs `passage_tracking` status)
- `src/lib/components/plans/HeroProgressStrip.svelte`
- `src/lib/components/plans/TodaysQueue.svelte`
- `src/lib/components/plans/CanonBookMatrix.svelte`
- `src/lib/components/ui/CompletionToast.svelte`

### Technical Implementation Details
1. **14-Day Rolling Velocity Calculation (`HeroProgressStrip.svelte`):**
   - Query count of chapters in `reading_plan_items` where `completed_at >= NOW() - INTERVAL '14 days'`.
   - `dailyVelocity = Math.max(completedLast14Days / Math.min(14, daysSincePlanStart), plan.daily_chapter_target)` (use actual 14-day pace once ≥ 1 day of history exists; fallback to target pace on Day 0).
   - `daysRemaining = Math.ceil(remainingChapters / dailyVelocity)`.
2. **Reading Time Estimation (`TodaysQueue.svelte`):**
   - Calculate estimated minutes from total word count of the assigned chapters in `verses` (`translation_code = 'en_bsb'`) divided by `200 WPM` (silent devotional/study reading speed), rounded to nearest minute.

### Guardrails & Non-Negotiables
- All numerical readouts (`28.7%`, `210/929`, `3.4 ch/day`, `80%`) must use `font-variant-numeric: tabular-nums` (`JetBrains Mono` or tabular `Inter`) so digits never jitter during live updates.
- **Per-visitor data (Subphase 1.5):** `toggle-chapter` calls `requireUser()` and loads the plan with `WHERE id = $1 AND user_id = $2`, returning `404` when it is not the visitor's plan. The `passage_tracking` row it syncs is the visitor's own (`user_id` from the session). Velocity, progress, and reading-time queries read only the visitor's plan items.

### Agent Verification Commands (DoD)
```bash
npm run check && npm test -- src/lib/server/plans/velocity.test.ts
```
