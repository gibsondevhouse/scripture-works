# Phase 3: Cover-to-Cover Reading Plans & Linear-Style Study Tracker

## 1. Executive Summary (For the Project Manager)

### What We Are Building & Why It Matters
Legacy Bible apps use aggressive gamification—red overdue badges, broken-streak alarms, and guilt-inducing push notifications—that make readers want to quit the moment life gets busy and they miss a weekend of reading.

Phase 3 replaces streak anxiety with calm, professional study management inspired by Linear:
1. **Flexible Cover-to-Cover Reading Plans:** Readers can start one of four structured tracks—*Canonical* (Genesis to Revelation), *Chronological* (historical order), *Balanced OT + NT Daily* (e.g., 3 Old Testament + 1 New Testament chapter a day), or a *Custom Target Pace* (pick a target finish date or daily chapter count).
2. **The Plan Dashboard & 66-Book Progress Matrix:** Shows overall completion percentage, a 14-day rolling reading speed forecast (*"Projected Finish: Nov 14 at current pace of 3.4 ch/day"*), Today's Reading Queue with automatic completion as you finish reading a chapter, and a visual grid of all 66 books showing a progress bar on every book.
3. **Zero-Guilt Rebalancing ("Shift Schedule"):** If a reader falls behind by a few chapters or days, there are no red warning icons or broken streaks. Instead, a calm banner offers `[ Rebalance Plan ]`, which redistributes the remaining unread chapters smoothly across the rest of the schedule in one click without erasing any past reading history.
4. **Linear-Style Study Queue, Priority/Status Tags & Markdown Notes:** Readers can flag any verse or passage with a Status (*Unread*, *Reading*, *Studying*, *Revisit*, *Completed*), a Priority (*Urgent*, *High*, *Medium*, *Low*), custom tags (`#covenant`, `#sermon-prep`), and rich Markdown notes—all manageable from the keyboard (`C`, `S`, `P`, `N`).

### Subphases in Phase 3
1. **[Subphase 3.1: Reading Plan Engine & 4 Schedule Track Generators](./subphase-3.1-reading-plan-engine-and-4-track-generators/README.md)**
2. **[Subphase 3.2: Plan Dashboard, Hero Progress Strip, Today's Queue & 66-Book Matrix](./subphase-3.2-plan-dashboard-todays-queue-and-66-book-matrix/README.md)**
3. **[Subphase 3.3: Zero-Guilt Rebalance ("Shift Schedule") Algorithm & UX](./subphase-3.3-zero-guilt-rebalance-shift-schedule/README.md)**
4. **[Subphase 3.4: Study Queue View, Priority/Status Taxonomy, Hotkeys & Markdown Notes](./subphase-3.4-study-queue-taxonomy-hotkeys-and-markdown-notes/README.md)**

---

## 2. Phase 3 Exit Gate (PM Sign-Off Checklist)

Before moving from Phase 3 to Phase 4, the Project Manager can verify:
- [ ] A user can create any of the 4 reading plan types and immediately see Today's Queue and the 66-Book Progress Matrix populate.
- [ ] Finishing the last verse of an assigned chapter in the reader (or pressing `C`) marks that chapter complete, shows a calm toast notification (`Genesis 14 marked complete · Next: Genesis 15 →`), and updates the book's progress bar.
- [ ] Simulating missed days displays the calm banner (`Behind schedule by 4 chapters · [ Rebalance Plan ]`) and clicking **Rebalance Plan** updates future dates cleanly with zero penalty messaging.
- [ ] Pressing `S`, `P`, or `N` on any passage lets the user set Status, Priority, Tags, and Markdown Notes, and those passages appear cleanly grouped and filterable inside the **Study Queue** screen.
- [ ] Everything above is private to the signed-in visitor: a second Google account sees none of the first account's plans, progress, tracking, or notes, and a signed-out visitor is shown one calm sign-in line instead of a pop-up.
- [ ] Notes, tags, and plan titles are unreadable in the raw database, and on a second device they stay locked until the notes passphrase is entered. Reading plans and tracking still work while locked.

---

## 3. Build Status (2026-11-27)

**Prototype built (in-memory sample data only, no DB persistence yet):**
- **3.1–3.3 Plan Engine, Dashboard & Rebalance:** `src/lib/plan.ts` (+ `src/lib/plan.spec.ts`) and `src/lib/components/plans/PlanDashboard.svelte` implement the Hero Progress Strip, Today's Queue checkboxes, 66-Book Progress Matrix, and one-click Zero-Guilt Rebalance (`rebalance()`).

**Remaining in Phase 3:**
- PostgreSQL persistence and per-user scoping (blocked on Subphase 1.5).
- The 4 schedule track generators (Canonical, Chronological, Balanced OT+NT, Custom Pace) and plan creation UI (3.1).
- Automatic chapter completion from the reader and `C` hotkey (3.2).
- **3.4 Study Queue, Priority/Status Taxonomy, Hotkeys (`S`, `P`, `N`) & Encrypted Markdown Notes** (not started; notes depend on Subphase 1.6).
