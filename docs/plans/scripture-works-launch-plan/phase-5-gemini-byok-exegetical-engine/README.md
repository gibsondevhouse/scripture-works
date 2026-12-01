# Phase 5: Google Gemini API (BYOK) Exegetical Engine

## 1. Executive Summary (For the Project Manager)

### What We Are Building & Why It Matters
Many Bible readers are understandably skeptical of AI features in Bible apps: they don't want to be forced into an AI subscription just to read Scripture, they don't want their private study notes sent to mystery servers, and they don't want ungrounded AI hallucinations about theology.

Phase 5 implements our **Bring Your Own Key (BYOK) Google Gemini Architecture**, designed around transparency, privacy, and strict scriptural grounding:
1. **100% Offline-First Without a Key:** If a user never adds a Gemini API key, the entire reading workspace, 10 translations, word diffs, reading plans, study queue, notes, and Scripture Echoes charts work **100% offline** with zero nagging pop-ups. Opening the Gemini tab without a key simply shows a calm, helpful card explaining how to connect a personal key if they ever want AI research assistance.
2. **Private Client-Side Key Management & Verification (`⌘,`):** In Settings, a user can paste their personal Google Gemini API key from Google AI Studio and click **Verify Key**. The key is stored locally inside their own browser storage container and connects directly from their browser to Google's Gemini API—never passing through intermediary servers. When verified, the indicator dot in the bottom-left sidebar turns green (`● Gemini Active`).
3. **Model & Thinking Depth Control:** Users can choose from the current Gemini lineup (**Gemini 3.5 Flash Lite** for instant lookups, **Gemini 4 Hydrogen** as the balanced default, **Gemini 4 Carbon** or **Gemini 4 Neon** for deep original-language syntax and multi-chapter reasoning, and **Gemini Embedding 2** for semantic note search) and set **Thinking Depth** (*Low*, *Medium*, *High*).
4. **Passage-Scoped Prompts, Interactive Citation Pills & Note Saving:** Every AI query is automatically locked to the exact verses and translations the user currently has open (`Scope: Gen 22:1–14 · Translations: BSB, YLT, he_wlc`). Every Bible reference in Gemini's answer turns into a clickable gold pill (`Hebrews 11:17`) that previews the verse on hover and jumps the reader on click. One click on `[ ✦ Save Insight to Passage Notes ]` saves the research straight into the user's Markdown study notes, while a live bottom bar shows exact token usage and estimated cost (`Est. Cost: ~$0.0021`).

### Subphases in Phase 5
1. **[Subphase 5.1: BYOK Settings Modal, Local Key Storage & Connection Verification](./subphase-5.1-byok-settings-modal-and-key-verification/README.md)**
2. **[Subphase 5.2: Model Selector, Thinking Depth, Active Context Bar & Quick Chips](./subphase-5.2-model-selector-thinking-depth-and-context-scope/README.md)**
3. **[Subphase 5.3: Streaming Citation Pills, Passage Note Bridge & Cost Telemetry](./subphase-5.3-streaming-citation-pills-note-bridge-and-telemetry/README.md)**

---

## 2. Phase 5 Exit Gate (PM Sign-Off Checklist)

Before moving from Phase 5 to Phase 6, the Project Manager can verify:
- [ ] With no API key saved, every non-AI feature in the workspace works seamlessly, and clicking the **Gemini** tab in the Right Drawer shows the clean setup invitation card (`[ Add API Key in Settings ]`).
- [ ] Opening Settings (`⌘,`), entering a Gemini API key, and clicking **Verify Key** tests the connection against Google's API and turns the Left Rail status indicator green (`● Gemini Active`).
- [ ] In the Gemini tab, the **Active Context Pill Bar** shows the currently open passage and translations, and clicking `✦ Why do these translations differ?` streams a grounded explanation comparing the active English and Hebrew/Greek texts.
- [ ] Every Bible verse mentioned in the AI response renders as a gold pill that previews the verse text on hover and navigates the reader on click.
- [ ] Clicking `[ ✦ Save Insight to Passage Notes ]` appends the insight to the passage's Markdown note, and the footer displays live token and estimated dollar cost telemetry.

---

## 3. Build Status (2026-11-30)

**Built. Not yet tried against Google with a real key.** No key was available while building, so the whole flow was exercised in the browser against a stand-in for Google's API, and the request, stream and key handling are covered by unit tests. Before sign-off, add a real key in Settings and run the exit gate above.

**What was built**
- **Key and settings (5.1).** `src/lib/stores/gemini.svelte.ts` and `src/lib/gemini/config.ts` keep the key, model and thinking depth in this browser's storage (`sw_gemini_byok_config`) and nowhere else. `src/lib/components/settings/SettingsModal.svelte` opens with `⌘,` or from the Gemini pill: masked field with Show/Hide, the AI Studio link, Verify key, Remove key and the privacy notice. `GeminiStatus.svelte` is the pill in the sidebar and top bar: green when verified, amber otherwise.
- **Asking (5.2).** `src/lib/components/gemini/GeminiPanel.svelte` sits behind the "Ask Gemini" switch at the top of the reader's side panel. The context bar shows the scope (the chosen verse, the whole chapter, or no passage) and the texts sent; below it are the model, thinking depth and the four quick questions. `src/lib/gemini/prompt.ts` builds the request: the exact wording of every text on screen plus the Hebrew or Greek, the rules (ground claims in the text, quote exactly, cite in full, no preaching), and the last four turns.
- **Answers (5.3).** `src/lib/gemini/client.ts` streams from Google. Answers are drawn by the same Markdown renderer as notes, with no raw HTML. `CiteText.svelte` and `src/lib/gemini/citations.ts` turn each real reference into a gold pill that links to the verse and previews it from the library (`GET /api/verse`). "Save insight to passage notes" appends the answer to the verse's encrypted note and records the model. The footer shows tokens and estimated cost for the session.
- **Trace lineage.** On the Echoes page, "Trace lineage with Gemini" under the comparison sends the origin and the picked passage, or every direct connection.

**Where the build differs from the specs**
- **Where it lives.** The side panel has no tabs, so Gemini is a switch at its top (Study / Ask Gemini). The study tools stay loaded behind it, so a note in progress is not lost.
- **File places.** Logic is in `src/lib/gemini/` and components in `src/lib/components/gemini/`, not `utils/` and `drawer/`. Tests are in `src/lib/gemini/gemini.spec.ts`.
- **Scope choices.** Chosen verse, whole chapter, or no passage. A chapter longer than about 60,000 characters across its texts is cut and the panel says so.
- **Models and prices.** The five models in the spec exist under those ids (checked against Google's model page on 2026-11-30). Prices are in `src/lib/gemini/models.ts`, checked the same day; Gemini 4 Carbon uses the rate that starts on 2026-12-01. A model with no known price shows tokens only. If Google's list for the key lacks a model, the selector says so.
- **Embedding model.** Listed for completeness but cannot be chosen. Search by meaning over notes is still an open PM decision and is not built.
- **Thinking depth.** Sent as `generationConfig.thinkingConfig.thinkingLevel`. If a model refuses the setting, the question is asked again without it.
- **Saving while signed out or locked.** The panel switches to the notes, which ask for sign-in or the passphrase; the answer is added once they open. Signing in reloads the page, so after that the answer must be asked for again.
- **Re-checking the key.** A verified key is trusted on later visits without asking Google again. If Google refuses it during a question, the pill turns amber.
- **Note's reader.** A note is sent only when "Include my note on this passage" is ticked, and the label then says it is sent to Google.

**Privacy and security**
- The key goes to Google only, in the `x-goog-api-key` header; never in an address, a cookie, a log or a request to scripture.works (PS-18). Tests assert this.
- `connect-src` now names `https://generativelanguage.googleapis.com` (PS-8).
- A later plain save no longer erases which model helped write a note.
