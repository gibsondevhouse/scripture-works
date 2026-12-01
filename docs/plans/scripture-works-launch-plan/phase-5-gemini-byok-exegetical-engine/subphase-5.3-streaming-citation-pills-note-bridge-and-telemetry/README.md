# Subphase 5.3: Streaming Citation Pills, Passage Note Bridge & Cost Telemetry

**Phase:** Phase 5 — Google Gemini API (BYOK) Exegetical Engine  
**Status:** Built — awaiting a check with a real key (2026-11-30). See the Build Notes in the [Phase 5 README](../README.md#3-build-status-2026-11-30).  
**Prerequisites:** Subphase 5.2  
**Unlocks:** Phase 6 (Demo & Launch)

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
This subphase completes the Gemini AI study loop by connecting AI responses back to the Bible text, to the user's personal study notes, to the Scripture Echoes map, and to a live cost meter:
1. **Interactive Gold Citation Pills:** Whenever Gemini mentions a Bible verse in its answer (like `Hebrews 11:17` or `Isaiah 53:5`), our app automatically turns that reference into a clickable gold-tinted pill button:
   - **Hovering** over the pill pops up a preview window showing the actual verse text from our local database (so you can immediately verify that the AI quoted it accurately).
   - **Clicking** the pill jumps the main Bible Reader straight to that verse.
2. **One-Click Note Capture (`[ ✦ Save Insight to Passage Notes ]`):** At the bottom of every AI response sits a button to save the insight directly into your Markdown study notes for the current passage, tagging which Gemini model helped generate it.
3. **Echo Lineage Tracing (`"✦ Trace Lineage with Gemini"`):** Clicking `"✦ Trace Lineage with Gemini"` inside the Scripture Echoes timeline or family tree sends the whole chain of connected verses into the AI drawer to explain how that biblical motif unfolds from Old Testament origin to New Testament fulfillment.
4. **Live Token & Spend Telemetry Bar:** At the very bottom of the AI drawer sits a transparent monospace meter showing exact token usage and estimated cost in real time:
   `Session: 4,210 tokens in / 1,120 tokens out · Est. Cost: ~$0.0021`

### What You Will See When It Is Done
- Streaming AI responses render with gold-tinted interactive scripture pills (`Hebrews 11:17`) that preview on hover and jump on click.
- Clicking `[ ✦ Save Insight to Passage Notes ]` appends the insight to the passage's Markdown note and flashes a confirmation badge (`Saved to Gen 22:1–14 Notes ✓`).
- The footer bar updates token counts and estimated dollar cost after every response.

### PM Acceptance & Sign-Off Checklist
- [ ] Run a prompt in the Gemini drawer: confirm every Bible reference in the output appears as a gold pill, hovering a pill previews the verse text from the database, and clicking a pill navigates the main reader to that verse.
- [ ] Click `[ ✦ Save Insight to Passage Notes ]` below an AI response, then switch to the **Notes** tab in the Right Drawer: confirm the AI insight was appended cleanly to the passage's Markdown note.
- [ ] From the **Echo Map**, select a branch (e.g., Isaiah 40:3 → Matthew 3:3) and click `"✦ Trace Lineage with Gemini"`: confirm the Right Drawer opens the Gemini tab and synthesizes how the passage develops across the canon.
- [ ] Check the bottom telemetry bar: confirm it displays `Session: X tokens in / Y tokens out · Est. Cost: ~$Z`.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 UI/UX Specification (Solo Bible Workspace)` — Section 6 (*Family-Tree Interactions*), Section 7 (*Live Token & Spend Telemetry*, *Interactive Citation Pills & Note Capture*), and Section 8 (*Table 4: `study_notes.source_ai_model`*):
  - **Interactive Citation Pills:** *"Every scripture reference generated in Gemini’s output automatically renders as a gold-tinted pill button (e.g., `<span class="cite-pill">Hebrews 11:17</span>`). Hovering previews the text in a floating popover; clicking navigates the main reader pane to that location."*
  - **Note Capture:** *"Every AI response box features a bottom utility button: `[ ✦ Save Insight to Passage Notes ]`. Clicking appends the structured output directly into the local markdown study note for the scoped verse."*
  - **Live Token & Spend Telemetry:** Monospace status readout at the bottom of the AI context drawer:
    `Session: 4,210 tokens in / 1,120 tokens out  ·  Est. Cost: ~$0.0021`

### Target Files to Create / Modify
- `src/lib/utils/citation-linkifier.ts` (regex + AST/HTML transformer scanning streaming Markdown blocks for canonical Bible references and replacing them with interactive `<button class="cite-pill" data-ref="...">` tokens validated against `reference-parser.ts`)
- `src/lib/components/drawer/GeminiWorkspaceTab.svelte` (main Right Drawer `Gemini` tab orchestrating streaming `streamGenerateContent` SSE calls, citation pill hover/click delegation, note capture bridge, and footer telemetry)
- `src/lib/components/drawer/CitationHoverPopover.svelte` (floating verse preview card fetching local verse text from `/api/chapter` or local cache on hover/focus)
- `src/lib/components/drawer/TelemetryFooter.svelte` (monospace token and estimated cost calculator bar)

### Technical Implementation Details
1. **Citation Pill Linkification (`citation-linkifier.ts`):**
   - Match canonical reference patterns `\b(?:[1-3]\s*)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+(?:[-–]\d+)?\b`.
   - Validate each match through `parseReference(match)` so non-biblical numbers or false positives are ignored.
   - Render valid references as `<button type="button" class="cite-pill" data-book="${bookAbbrev}" data-chapter="${chapter}" data-verse="${verseStart}">${match}</button>`.
2. **Note Capture Bridge (`saveInsightToNotes`):**
   - In the browser: decrypt the active passage's existing note, append `\n\n---\n### ✦ Gemini Exegetical Insight (${modelId})\n${responseMarkdown}`, re-encrypt the whole note, and send the new `body_enc` envelope with `source_ai_model = modelId` to `/api/notes`. The server cannot do the appending, because it never holds the note text (Subphase 1.6; Privacy & Security Standard, PS-24 and PS-28).
   - Saving requires sign-in and unlocked notes. If the visitor is signed out, has no key yet, or the notes are locked, show the matching inline panel (`SignInPrompt`, `SetPassphrasePanel`, or `UnlockPanel`) and complete the save afterwards.
3. **Token & Cost Telemetry (`TelemetryFooter.svelte`):**
   - Read `usageMetadata.promptTokenCount` and `usageMetadata.candidatesTokenCount` from Gemini API responses, accumulate across the session, and multiply by per-1M-token input/output rates for the selected model tier.

### Guardrails & Non-Negotiables
- Never inject unescaped HTML from AI responses—sanitize Markdown before applying `citation-linkifier.ts`.

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/utils/citation-linkifier.test.ts && npm run check
```
