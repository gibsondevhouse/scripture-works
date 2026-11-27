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

## 3. Build Status (2026-11-27)

**Not Started.** `vite.config.ts` already notes that Phase 5 will add `https://generativelanguage.googleapis.com` to the CSP `connect-src` directive when BYOK Gemini support is built. Note saving (5.3) also depends on Subphase 1.6 (encrypted notes).
