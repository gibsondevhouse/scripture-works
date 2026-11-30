# Subphase 3.1: Reading Plan Engine & 4 Schedule Track Generators

**Phase:** Phase 3 — Cover-to-Cover Reading Plans & Linear-Style Study Tracker  
**Status:** Prototype Built (2026-11-27) — `src/lib/plan.ts` + `src/lib/plan.spec.ts` implement `samplePlan()`, `progress()`, `bookProgress()`, `overdue()`, `queue()`, `finishDay()`, `rebalance()`, and `toggle()` in memory. Remaining: 4 schedule track generators (Canonical, Chronological, Balanced OT+NT, Custom), DB persistence, and user scoping (blocked on Subphase 1.5).  
**Engine built (2026-11-27):** all four tracks exist. Canonical, Chronological and Balanced are plan orders, and Custom is the plan builder (any books, any of the three orders, a pace by days, finish date or chapters a day, and chosen reading days). See the Phase 3 build status. The spec's `PlanBuilderModal` became a full screen, `PlanBuilder.svelte`.  
**Chronological order built (2026-11-27):** `scripts/derive-chronology.ts` (`npm run data:chronology`) derives all 1,189 chapters in historical order from a pinned commit of [Theographic Bible Metadata](https://github.com/robertrouse/theographic-bible-metadata) (CC BY-SA 4.0) and writes `src/lib/data/chronological-order.ts`, shared by browser and server. `orderedChapters()` in `src/lib/plans/schedule.ts` feeds the chronological order, replacing the old book-by-era ordering. Tests: `src/lib/plans/chronological-order.spec.ts`. The order and its year labels are CC BY-SA, so the credits page must name the source (see the Phase 1 credits note).  
**Prerequisites:** Phase 2 Complete, Subphase 1.5 (accounts and per-user data), and Subphase 1.6 (encryption of visitor writing)  
**Pulled forward (PM, 2026-11-25):** the plan generators and the "today's chapters" query ship early, in [Subphase 1.5, Build Plan step 6](../../phase-1-foundation-and-safe-corpus-data-pipeline/subphase-1.5-accounts-sign-in-and-per-user-data/README.md#3-build-plan-2026-11-25), without typed plan titles. Custom titles wait for Subphase 1.6.  
**Unlocks:** Subphase 3.2 and Subphase 3.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Different Bible readers study at different rhythms. Some want to read straight through from Genesis 1 to Revelation 22; others want to read events in the historical order they occurred (for instance, reading the Psalms of David alongside David's life in 1 & 2 Samuel); others want a daily blend of Old Testament and New Testament chapters; and some have a specific target date in mind (like finishing in 90 days or by December 31).

This subphase builds the scheduling math and database engine for all four tracks:
1. **Canonical Cover-to-Cover:** All 1,189 chapters in standard book order from Genesis 1 to Revelation 22 (or 1,334 chapters if the optional Apocrypha toggle is turned on).
2. **Chronological Order:** All 1,189 chapters arranged in historical timeline sequence.
3. **Balanced OT + NT Daily:** Pulls chapters simultaneously from the Old Testament (929 chapters) and New Testament (260 chapters) every day (e.g., 3 OT + 1 NT chapter per day) so the reader stays immersed in both Testaments.
4. **Custom Target Builder:** The reader picks either a desired **Daily Chapter Pace** (e.g., 2 chapters/day) or a **Target Finish Date**, and the engine automatically calculates the exact daily assignments.

### What You Will See When It Is Done
- A clean **"New Reading Plan" modal builder** in the Plans view where a user can select one of the four tracks, pick their pace or target completion date, preview the estimated daily reading time, and click **Create Plan**.

### PM Acceptance & Sign-Off Checklist
- [ ] Create a **Canonical** plan at 4 chapters/day: confirm it schedules all 1,189 chapters across ~298 days starting today.
- [ ] Create a **Chronological** plan: confirm Genesis is followed by early historical/Job chapters rather than straight canonical order.
- [ ] Create a **Balanced OT + NT** plan: confirm each day's assignment includes both Old Testament and New Testament chapters (e.g., Genesis 1–3 + Matthew 1).
- [ ] Create a **Custom Target Date** plan: pick a date 6 months from today and confirm the engine automatically computes the required chapters per day to land on that exact finish date.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 UI/UX Specification (Solo Bible Workspace)` — Section 4 (*Core Workflow B — Cover-to-Cover Reading Plans*) & Section 8 (*Solo Workspace Data Extensions*):
  - **Four Core Engine Templates:**
    1. `canonical`: Genesis 1 through Revelation 22 (`1,189` chapters; optional Apocrypha toggle adds `145` chapters).
    2. `chronological`: Historical progression based on modern manuscript consensus.
    3. `balanced`: Parallel daily tracks (e.g., 3 Old Testament chapters + 1 New Testament chapter per day).
    4. `custom`: User inputs start date and target completion date (or desired daily chapter count); engine generates dynamic daily assignment buckets.
  - **Backing Tables:** `reading_plans` and `reading_plan_items`.

### Target Files to Create / Modify
- `src/lib/server/plans/chronological-order.ts` (deterministic canonical chapter sequence array for all 1,189 chapters in chronological order)
- `src/lib/server/plans/plan-generator.ts` (pure schedule generator producing `reading_plan_items` rows for `canonical`, `chronological`, `balanced`, and `custom` plans)
- `src/routes/api/plans/+server.ts` (`GET` active plan + stats; `POST` create new plan and batch-insert `reading_plan_items`)
- `src/lib/components/plans/PlanBuilderModal.svelte` (UI modal for configuring and launching a plan)

### Technical Implementation Details
1. **Schedule Generation Algorithm (`plan-generator.ts`):**
   - Total canonical chapters = `1,189` (`929` OT + `260` NT).
   - If user specifies `target_end_date`, compute `totalDays = Math.max(1, differenceInCalendarDays(targetEndDate, startDate) + 1)`, and distribute chapters evenly across `totalDays` using Bresenham-style fractional distribution (`Math.floor((dayIndex + 1) * totalChapters / totalDays) - Math.floor(dayIndex * totalChapters / totalDays)`) so the plan finishes on the exact `target_end_date`.
   - For `balanced` track: maintain two cursors (`otCursor` over the 929 OT chapters, `ntCursor` over the 260 NT chapters) and assign `Math.max(1, dailyTarget - 1)` OT chapters + `1` NT chapter per day until one cursor completes, then allocate the full daily target to the remaining cursor.
2. **Batch Insertion:**
   - Insert all `1,189` `reading_plan_items` rows in a single parameterized PostgreSQL transaction (`<50ms`).

### Guardrails & Non-Negotiables
- Setting a new plan as `is_active = true` must transactionally set any previous active plan's `is_active = false` without deleting historical completion records. "Previous active plan" means the signed-in visitor's own plan, never another visitor's.
- **Per-visitor data (Subphase 1.5):** `/api/plans` calls `requireUser()` first. `GET` returns only plans where `user_id` is the signed-in visitor; `POST` writes `user_id` from the session, never from the request. Signed-out requests receive `401`, and `PlanBuilderModal` is replaced by the inline `SignInPrompt`.
- **Encryption (Subphase 1.6):** the plan title is free text, so the browser encrypts it and `POST` stores only the `title_enc` envelope. The plan id is generated in the browser so the envelope is bound to its row. Plan type, dates, daily target, and the schedule stay readable because the server computes with them.

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/server/plans/plan-generator.test.ts && npm run check
```
