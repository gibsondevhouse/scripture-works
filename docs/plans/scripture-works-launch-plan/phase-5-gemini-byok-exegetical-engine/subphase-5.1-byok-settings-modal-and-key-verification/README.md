# Subphase 5.1: BYOK Settings Modal, Local Key Storage & Connection Verification

**Phase:** Phase 5 — Google Gemini API (BYOK) Exegetical Engine  
**Status:** Built — awaiting a check with a real key (2026-11-30). See the Build Notes in the [Phase 5 README](../README.md#3-build-status-2026-11-30).  
**Prerequisites:** Phase 2 Complete  
**Unlocks:** Subphase 5.2 and Subphase 5.3

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
This subphase builds the front door and security layer for optional AI integration:
1. **The Unconfigured Zero-Key Drawer State:** When a user opens the **Gemini** tab in the Right Drawer before configuring an API key, they see a calm explanation card with a single button: `[ Add API Key in Settings ]`.
2. **The Settings → Gemini API Configuration Modal (`⌘,`):**
   - **Masked Input Field (`AIzaSy...`):** Hides the key characters like a password field, with an eye toggle to reveal/hide it and a direct link out to `Get an API key from Google AI Studio ↗`.
   - **Verify Key Button:** Clicking **Verify Key** runs a lightweight check directly from the browser against Google's `models.list` endpoint. If valid, it saves the key locally and turns the Left Rail footer pill from Amber (*Key Unverified / Offline*) to Emerald Green (`● Gemini Active`).
   - **Clear Privacy Notice:** Displays the exact privacy guarantee from our specification:
     *"Your Gemini API key is stored locally within your secure storage container. Requests are sent directly from your client to Google’s Gemini API endpoints. Your key and private study notes are never transmitted to external intermediary servers."*

### What You Will See When It Is Done
- Pressing `⌘,` (or clicking `⚙ Settings` in the bottom-left rail) opens the Settings modal with the Gemini API Configuration panel, masked key input, Verify Key button, and privacy transparency notice.
- The bottom-left Gemini status pill reflects real-time verification state (Amber when no key is set; Emerald Green `#3ECF8E` when verified).

### PM Acceptance & Sign-Off Checklist
- [ ] Open the Right Drawer **Gemini** tab with no key configured: confirm it shows the calm setup prompt (`[ Add API Key in Settings ]`) and zero error alerts.
- [ ] Click `[ Add API Key in Settings ]` (or press `⌘,`): confirm the Settings modal opens with the masked input field, the link to Google AI Studio, and the privacy notice.
- [ ] Test **Verify Key** with an invalid string: confirm it shows a clear, helpful message (*"Verification failed: Invalid API key"*) and keeps the sidebar dot Amber.
- [ ] Test **Verify Key** with a valid Gemini key (or mock verification in test mode) and test `[ Remove Key ]`: confirm the sidebar indicator turns Emerald Green when verified and reverts to Amber when removed.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Source Document:** `v1 UI/UX Specification (Solo Bible Workspace)` — Section 2.1 (*Utility Footer*) and Section 7 (*Google Gemini API (BYOK) UX & Security Design*):
  - **Utility Footer:**
    - **Gemini BYOK Pill:** Green dot (`#3ECF8E`) = Verified key & model connected; Amber dot (`#E5A93C`) = Key unverified / missing.
    - **Settings Trigger (`⌘,`):** Direct modal access to preferences and API configuration.
  - **Unconfigured Drawer Card:**
    ```text
    ✦ Google Gemini API Integration
    Bring your own API key to enable exegesis assistance,
    original language synthesis, and semantic search.
    [ Add API Key in Settings ]
    ```
  - **Settings → Gemini API Configuration Panel:**
    - Masked input field (`AIzaSy...`) with visibility toggle.
    - Direct link out: `Get an API key from Google AI Studio ↗` (`https://aistudio.google.com/apikey`).
    - **Verify Key** button triggers lightweight validation call (`GET https://generativelanguage.googleapis.com/v1beta/models`, with the key sent in the `x-goog-api-key` header — never in the address).
    - **Security & Privacy Transparency Notice** *(reworded 2026-11-25 so every statement is true now that notes are saved to an account)*: *"Your Gemini API key is stored only in this browser. Requests go directly from your browser to Google’s Gemini API. The key is never sent to scripture.works. The passage and question you send — and any note you choose to include — go to Google under Google’s terms."*

### Target Files to Create / Modify
- `src/lib/stores/gemini-config.svelte.ts` (client-only Svelte 5 Runes store managing API key in browser storage, verification status `'missing' | 'verifying' | 'verified' | 'invalid'`, selected model, thinking depth, and cumulative session token/cost counters)
- `src/lib/components/settings/SettingsModal.svelte` (`⌘,` modal housing Gemini API Configuration and Typography/Workspace preferences)
- `src/lib/components/drawer/GeminiEmptyState.svelte` (zero-key invitation card inside the Right Drawer `Gemini` tab)

### Technical Implementation Details
1. **Client-Only Key Storage & Verification (`gemini-config.svelte.ts`):**
   - Store the key strictly in browser `localStorage` under `sw_gemini_byok_config` (never send the key in cookies or to SvelteKit server endpoints).
   - `verifyKey(candidateKey: string)` executes a client-side `fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=5', { headers: { 'x-goog-api-key': candidateKey } })`.
   - On HTTP 200, set `status = 'verified'`, persist key, and emit status update to Left Rail pill.

### Guardrails & Non-Negotiables
- **NEVER** transmit or log the user's Gemini API key to any SvelteKit backend route or server log. All Gemini requests execute directly from the client browser to `generativelanguage.googleapis.com`.
- Accounts (Subphase 1.5) do not change this. The key is **never** saved to the visitor's account, session, or any database table, so it is entered once per browser. Signing in with Google does not supply a Gemini key and must not request any Gemini scope. The Gemini drawer works the same whether the visitor is signed in or signed out; only saving an AI answer as a note requires sign-in.
- The key is sent to Google only in the `x-goog-api-key` request header, never in a URL, and is never written to a log or an error report (Privacy & Security Standard, PS-18). Because the key sits in browser storage, any script-injection flaw would expose it: AI output and notes are always sanitised before display (PS-12).

### Agent Verification Commands (DoD)
```bash
npm test -- src/lib/stores/gemini-config.test.ts && npm run check
```
