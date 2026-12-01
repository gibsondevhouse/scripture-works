# Subphase 5.2: Model Selector, Thinking Depth, Active Context Bar & Quick Chips

**Phase:** Phase 5 — Google Gemini API (BYOK) Exegetical Engine  
**Status:** Built — awaiting a check with a real key (2026-11-30). See the Build Notes in the [Phase 5 README](../README.md#3-build-status-2026-11-30).  
**Prerequisites:** Subphase 5.1  
**Unlocks:** Subphase 5.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
Generic AI chatbots don't know which Bible chapter you are reading or which translations you are comparing unless you copy-and-paste paragraphs of text into every prompt.

In `scripture.works`, the AI drawer is **context-grounded automatically**:
1. **The Active Context Pill Bar:** At the top of the Gemini drawer sits a live pill bar showing the exact verses and translations automatically attached to your question:
   `Scope: Gen 22:1–14 · Translations: BSB, YLT, he_wlc`
   Clicking the pill bar lets you adjust the scope in one click: **Lock to Selected Verse**, **Expand to Full Chapter**, or **Include All Pinned Columns**.
2. **Model Selector & Thinking Depth Control:**
   - **Model Selector:** Lets the user pick the right Gemini model for the task:
     - `Gemini 3.5 Flash Lite` (`gemini-3.5-flash-lite`) — Instant verse queries & low token usage.
     - `Gemini 4 Hydrogen` (`gemini-4-hydrogen`, **Default**) — Balanced intelligence for comparative exegesis & notes.
     - `Gemini 4 Carbon` (`gemini-4-carbon`) — Deep reasoning for original Hebrew/Greek syntax and theological synthesis.
     - `Gemini 4 Neon` (`gemini-4-neon`) — High-reasoning alternative for multi-chapter contextual analysis.
     - `Gemini Embedding 2` (`gemini-embedding-2`) — Vector engine for semantic search over personal notes.
   - **Thinking Depth Segmented Control:** `[ Low ] [ Medium (Default) ] [ High ]` to control reasoning effort before generating.
3. **One-Click Contextual Action Chips:** Four smart prompt chips sit right above the message box so the user doesn't even have to type:
   - `✦ Why do these translations differ?`
   - `✦ Original Hebrew/Greek syntax nuance`
   - `✦ Historical & cultural setting`
   - `✦ Related Old/New Testament cross-references`

### What You Will See When It Is Done
- Navigating from Genesis 1 to John 3 in the Reader automatically updates the Gemini drawer's **Active Context Pill Bar** (`Scope: John 3:16 · Translations: BSB, KJV, grc_grctr`).
- Users can pick their Gemini model, toggle Thinking Depth (`Low` / `Medium` / `High`), and click any of the four quick-prompt chips to launch a richly grounded analysis.

### PM Acceptance & Sign-Off Checklist
- [ ] Open the Gemini drawer while viewing Genesis 22 with `BSB`, `YLT`, and `Hebrew · WLC` open: confirm the **Active Context Pill Bar** displays `Scope: Gen 22 · Translations: BSB, YLT, he_wlc`.
- [ ] Click the Context Pill Bar and switch between `Lock to Active Verse`, `Full Chapter`, and `Clear Context Scope`: confirm the scope badge updates immediately.
- [ ] Open the Model Selector dropdown: confirm all five specified Gemini models are listed with their study descriptions, and `Gemini 4 Hydrogen` is selected by default.
- [ ] Confirm the Thinking Depth segmented control (`Low` / `Medium` / `High`) and all four `✦` quick-action chips are visible and interactive.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 UI/UX Specification (Solo Bible Workspace)` — Section 7 (*Model Selector, Thinking Depth Selector & Scoped AI Drawer Experience*):
  - **Model Selector Lineup:**
    | Model Target | Identifier | Optimal Study Usage |
    | :--- | :--- | :--- |
    | **Gemini 3.5 Flash Lite** | `gemini-3.5-flash-lite` | Instant verse queries, rapid translation lookups, low token usage |
    | **Gemini 4 Hydrogen** | `gemini-4-hydrogen` | **Default:** Balanced intelligence for comparative exegesis & notes |
    | **Gemini 4 Carbon** | `gemini-4-carbon` | Deep reasoning: Original language syntax, complex theological synthesis |
    | **Gemini 4 Neon** | `gemini-4-neon` | High-reasoning alternative for multi-chapter contextual analysis |
    | **Gemini Embedding 2** | `gemini-embedding-2` | Vector generation engine for semantic search over personal notes |
  - **Thinking Depth Selector:** Segmented control `[ Low ] [ Medium (Default) ] [ High ]`.
  - **Active Context Pill Bar:** `Scope: Gen 22:1–14 · Translations: BSB, YLT, he_wlc` with click options (`Lock to Verse`, `Expand to Full Chapter`, `Clear Context Scope`).
  - **One-Click Contextual Action Chips:**
    - `✦ Why do these translations differ?`
    - `✦ Original Hebrew/Greek syntax nuance`
    - `✦ Historical & cultural setting`
    - `✦ Related Old/New Testament cross-references`

### Target Files to Create / Modify
- `src/lib/utils/gemini-prompt-assembler.ts` (assembles the grounded system prompt injecting the exact verse text of all active columns plus the underlying `he_wlc` or `grc_grctr` original language text and any known `scripture_echoes` for the scoped passage)
- `src/lib/components/drawer/GeminiContextBar.svelte` (scope pill bar, model selector dropdown, and thinking depth segmented control)
- `src/lib/components/drawer/GeminiActionChips.svelte` (the 4 one-click contextual prompt chips)

### Technical Implementation Details
1. **Grounded Prompt Assembly (`gemini-prompt-assembler.ts`):**
   - When the user clicks `✦ Why do these translations differ?` or submits a custom question, automatically include in the system instruction:
     - The exact verse text for every pinned translation in the current scope (`Active Verse`, `Highlighted Range`, or `Current Chapter`).
     - The original Hebrew (`he_wlc` for OT) or Greek (`grc_grctr` for NT) text for those verses from local PostgreSQL data so translation divergence analysis is always anchored in the actual source manuscript text.
     - Explicit formatting instruction to cite every scripture reference in standard canonical format (e.g., `Isaiah 40:3`, `Hebrews 11:17`, `Genesis 22:1-14`) so the client citation pill parser can linkify them reliably.
2. **Model Identifier Fallback Mapping:**
   - Map logical display identifiers (`gemini-4-hydrogen`, `gemini-4-carbon`, `gemini-4-neon`, `gemini-3.5-flash-lite`) cleanly with configurable API model ID resolution so the client works seamlessly against Google AI Studio's REST streaming endpoint.

### Guardrails & Non-Negotiables
- System instructions must strictly forbid devotional fluff or speculative doctrinal preaching, instructing the model to maintain **Tool-Grade Rigor** (linguistic, historical, textual-critical, and canonical cross-reference precision).
- **Personal notes and the embedding model:** notes are encrypted so the server cannot read them (Subphase 1.6). An embedding of a note reveals much of its meaning, so note embeddings must never be stored on or sent to the `scripture.works` server (Privacy & Security Standard, PS-28). "Semantic search over personal notes" is therefore either computed and kept entirely in the visitor's browser or left out of v1 — PM to decide; until then, do not build it.
- A visitor's note is included in a Gemini request only when the visitor explicitly adds it to the context, and the Active Context Bar shows that it is included.

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/utils/gemini-prompt-assembler.test.ts && npm run check
```
