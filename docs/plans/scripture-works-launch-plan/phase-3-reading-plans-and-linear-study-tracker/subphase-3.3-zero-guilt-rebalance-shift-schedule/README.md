# Subphase 3.3: Zero-Guilt Rebalance ("Shift Schedule") Algorithm & UX

**Phase:** Phase 3 — Cover-to-Cover Reading Plans & Linear-Style Study Tracker  
**Status:** Prototype Built (2026-11-27) — Working in `src/lib/plan.ts` (`rebalance()`, `overdue()`) and `PlanDashboard.svelte` on sample data. Remaining: persist rebalanced schedule items to PostgreSQL (blocked on Subphase 1.5 / 3.1).  
**Prerequisites:** Subphase 3.2  
**Unlocks:** Subphase 3.4

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
"Zero-Guilt Rebalancing" is one of the defining philosophical features of `scripture.works` (highlighted in both our Brand Identity Guide and on the landing page).

In traditional Bible apps, if a reader gets sick or travels for three days and misses 9 chapters, the app greets them with red "OVERDUE" badges, a reset "0-day streak" counter, and a daunting stack of 12 chapters they have to cram into a single day to catch up.

Our system takes the opposite approach:
- **Zero Streak Penalties:** There is no streak counter anywhere in the app.
- **Calm Detection Banner:** When there are unread chapters scheduled before today (`scheduled_date < today` and `completed_at IS NULL`), a quiet, non-judgmental banner appears above Today's Queue:
  `Behind schedule by 4 chapters · [ Rebalance Plan ]`
- **One-Click Redistribution:** Clicking **Rebalance Plan** leaves every completed chapter untouched in the user's history and smoothly shifts all remaining unread chapters forward starting from today—either keeping the same daily pace (shifting the finish date out by the missed days) or redistributing evenly across the remaining days to keep the original finish date.

### What You Will See When It Is Done
- When a plan has past-due unread chapters, the calm gold/slate banner `Behind schedule by N chapters · [ Rebalance Plan ]` appears at the top of Today's Queue.
- Clicking `[ Rebalance Plan ]` instantaneously recalculates the schedule, clears the backlog into a normal daily queue for today, and shows a brief confirmation: `Schedule rebalanced · Today's queue updated`.

### PM Acceptance & Sign-Off Checklist
- [ ] Simulate falling behind (or use a plan started 3 days ago with unread chapters): confirm the banner reads `Behind schedule by N chapters · [ Rebalance Plan ]` with **no red error colors** and **no broken-streak messaging**.
- [ ] Click `[ Rebalance Plan ]`: confirm that Today's Queue immediately resets to a normal single day's reading load, previously completed chapters remain marked complete, and the banner disappears.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Documents:**
  - `Brand Identity — scripture.works` — Section 2.4 (*Voice Microcopy: On-Brand vs. Off-Brand*):
    - **On-Brand:** `Behind by 2 days · Rebalance Plan`
    - **Off-Brand (Forbidden):** `Oh no! You broke your 14-day streak!`
  - `v1 UI/UX Specification (Solo Bible Workspace)` — Section 4.4 (*Zero-Guilt Rebalance — "Shift Schedule"*):
    - *"If a user misses reading days, the system explicitly avoids displaying aggressive red overdue badges or broken streak penalties. Instead, a calm banner appears: `Behind schedule by 4 chapters · [ Rebalance Plan ]`. Clicking Rebalance Plan smoothly redistributes unread chapters across the remaining schedule without loss of historical logs."*

### Target Files to Create / Modify
- `src/lib/server/plans/rebalance.ts` (deterministic transactional rebalance algorithm)
- `src/routes/api/plans/[planId]/rebalance/+server.ts` (`POST` endpoint executing the rebalance transaction and returning updated plan + today's queue)
- `src/lib/components/plans/RebalanceBanner.svelte` (calm inline banner component rendered when `overdueChapterCount > 0`)

### Technical Implementation Details
1. **Backlog Detection Query:**
   ```sql
   SELECT COUNT(*) AS overdue_chapters,
          COUNT(DISTINCT scheduled_date) AS overdue_days
   FROM reading_plan_items
   WHERE plan_id = $1
     AND completed_at IS NULL
     AND scheduled_date < CURRENT_DATE;
   ```
2. **Rebalance Redistribution Algorithm (`rebalance.ts`):**
   - Fetch all uncompleted `reading_plan_items` for `plan_id` ordered by their original canonical/plan sequence (`scheduled_date ASC, id ASC`).
   - Support two rebalance modes (defaulting to `'keep_pace'`, with optional toggle `'keep_end_date'`):
     - **`keep_pace` (Shift Schedule — Default):** Assign `daily_chapter_target` chapters per day starting at `CURRENT_DATE`, advancing `scheduled_date` by `+1 day` per bucket, and update `reading_plans.target_end_date` to the new final date.
     - **`keep_end_date` (Compress Schedule):** Redistribute all uncompleted chapters evenly across the days between `CURRENT_DATE` and `GREATEST(target_end_date, CURRENT_DATE + 1)` using Bresenham integer distribution, updating `daily_chapter_target`.
   - Execute all `UPDATE reading_plan_items SET scheduled_date = ...` in a single atomic transaction; **never** modify rows where `completed_at IS NOT NULL`.

### Guardrails & Non-Negotiables
- **NEVER** use red/destructive semantic colors (`#EF4444`) on the rebalance banner; style with `--bg-surface` (`#111317`), `1px` border `rgba(212, 163, 89, 0.28)`, and `--accent-gold` (`#D4A359`) / `--text-secondary` (`#8A909E`).
- **NEVER** delete or overwrite `completed_at` timestamps on completed chapters during a rebalance.
- **Per-visitor data (Subphase 1.5):** the rebalance endpoint calls `requireUser()` and confirms the plan belongs to the visitor (`WHERE id = $1 AND user_id = $2`, else `404`) before running the backlog query or any `UPDATE`. A rebalance must never touch another visitor's plan items.

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/server/plans/rebalance.test.ts && npm run check
```
