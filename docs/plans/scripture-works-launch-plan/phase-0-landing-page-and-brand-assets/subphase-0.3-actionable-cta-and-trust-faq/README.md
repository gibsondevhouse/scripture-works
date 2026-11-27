# Subphase 0.3: Actionable Visitor CTA & Plain-English Trust FAQ

**Phase:** Phase 0 — Pre-Launch Landing Page Hardening & Brand Asset Completion  
**Status:** Superseded (2026-11-27) — The static waitlist/FAQ landing page was superseded by the Atlas home page (`src/routes/(site)/+page.svelte`) and the `/login` door (`src/routes/(site)/login/+page.svelte`).  
**Prerequisites:** Subphase 0.2  
**Unlocks:** Subphase 0.4

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
In the design critique, the **single highest-priority failure (`[P0] There is nothing to do`)** was that an interested visitor arrives, reads about the product, and leaves empty-handed because there is no button or signup form anywhere on the page. Worse, the only clickable link at the bottom of the page (`scripture.works`) just reloads the exact same page.

At the same time, two types of visitors have immediate questions that the page currently leaves unanswered:
- **Everyday readers ("Jordan" & "Casey" personas in the critique):** *"Do I have to know what an API key is just to read the Bible here? Is it an app or a website? Why aren't translations like the ESV or NIV on the list?"*
- **Seminary/sermon-prep readers ("Miriam" persona in the critique):** *"Which Greek and Hebrew manuscripts are used? How are AI answers kept faithful to the text? Where do my study notes live, and can I export them?"*

This subphase adds:
1. **A Real Call-to-Action (CTA) Component** directly in the hero section and repeated in the closing section (an early-access / launch-notification email capture with instant confirmation state, plus a direct jump/preview action).
2. **A Plain-English "Common Questions" Trust Section** right before the footer that answers every one of those objections clearly and replace technical builder jargon (`he_wlc`, `grc_grctr`, `BYOK drawer`, `node re-rooting`) with benefit-focused language.

### What You Will See When It Is Done
- **Hero & Footer Action Bar:** A clean input bar (`Get notified at launch` / `Request early access`) with proper keyboard focus, validation, and a calm confirmation message when submitted—plus removal of the self-reloading `scripture.works` link.
- **Plain-English Copy Audit:** Section titles and descriptions frame features by *what they do for the reader* (e.g., *"Optional AI study assistant (Bring your own Gemini key)"* instead of *"Bring your own Gemini API key"*, with "100% offline-first" promoted to a whole-product guarantee rather than buried under AI).
- **A 4-Card "At a Glance / FAQ" Block** answering:
  1. *Do I need an AI key to use scripture.works?* (No—reading, comparing, plans, echoes, and notes work 100% offline without any key.)
  2. *Why these 10 translations?* (Public-domain and open-license texts like the modern Berean Standard Bible and World English Bible allow instant offline storage, word-level diffing, and zero subscription lock-in.)
  3. *Which original-language texts are included?* (The Westminster Leningrad Codex for Old Testament Hebrew and the 1894 Scrivener Textus Receptus for New Testament Greek.)
  4. *Where do my study notes and API key live?* (Your notes are encrypted in your own browser before they are saved to your account, so nobody else can read them — not even us. You can export them as clean Markdown at any time. Because only you hold the passphrase, we cannot reset it if you lose it. Your API key stays in your browser, connects directly to Google Gemini, and is never sent to our servers or anyone else's.) *Answer revised after the PM decisions of 2026-11-25 — see Subphases 1.5 and 1.6.*

### PM Acceptance & Sign-Off Checklist
- [ ] Test the Call-to-Action form in both the hero and closing sections: submitting an email shows a clear confirmation state, and submitting an empty or invalid address shows a polite, non-jarring message.
- [ ] Read through the five feature descriptions and the new FAQ block: confirm a layperson can understand every sentence without knowing software engineering terms.
- [ ] Click every link on the page: confirm no link pointlessly reloads the current page.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **Critique Reference:** `.impeccable/critique/2026-11-24T10-36-02Z__index-html.md`
  - **`[P0] There is nothing to do:`** *"Fix: one 'notify me' control under the triad and again in `#soon`, with success and error states and honest microcopy; or a launch month plus a follow link. Remove the self-link."*
  - **`[P1] Copy is in the builder's vocabulary and leaves the obvious objections open:`** *"Unanswered: price, platform, date, who makes it, where notes and the key are stored, why no modern translations, how AI answers are grounded... Fix: name features by benefit, use human labels in the mock, one name per concept, and a short block of plain answers before the closer."*
  - **Minor Observations:** *"'Works offline first' is a whole-product fact filed under the AI key."*
- **Brand Identity Reference:** `Brand Identity — scripture.works` (Section 2: Voice Microcopy — sparse, literal, calm, tool-grade rigor).

### Target Files to Modify
- `/Users/gibdevlite/Desktop/scripture-works/index.html`

### Technical Implementation Details
1. **Early-Access Notification Control (`.notify-form`):**
   - Place below the single lede sentence in `.hero` and in `#soon` (`.closing`).
   - Style inputs per `v1 UI/UX Specification` Section 1:
     - Recessed input background `#0E1014` (`--bg-input`), inner top shadow `inset 0 1px 2px rgba(0,0,0,0.45)`, `1px` border `rgba(255, 255, 255, 0.14)` on focus, `2px` `--gold` focus-visible ring.
   - Include accessible `<label class="sr-only">Email address</label>`, `type="email"`, `required`, `aria-live="polite"` status message container, and `localStorage` persistence of requested state (ready to wire to SvelteKit `/api/waitlist` in Phase 1).
2. **Header Navigation Links:**
   - Since the page has section IDs (`#launch`, `#focus`, `#faq`, `#soon`), add quiet anchor links in `.top` header (`Features`, `Design`, `FAQ`, `Early Access`) so the 4,000px page is effortlessly navigable.
3. **Copy De-Jargoning & Vocabulary Unification:**
   - Replace raw `he_wlc` and `grc_grctr` in prose with *"Westminster Leningrad Codex (Hebrew)"* and *"Textus Receptus (Greek)"*.
   - Rename Feature `v.` from *"Bring your own Gemini API key"* to *"Optional, passage-grounded AI assistant (BYOK)"*, making clear in the heading that AI is optional and the entire core workspace is 100% offline-first.
   - Remove the self-referential `<a href="https://scripture.works">scripture.works</a>` link in `#soon`.
4. **Plain Answers Section (`section#faq`):**
   - Add a 2×2 grid (`.items` pattern) directly above `#soon` addressing the four core reader questions (Offline-first & no AI required; Why the 10 open/public-domain texts including modern BSB; Original-language manuscripts; Private account notes with Markdown export & browser-only BYOK key security).
   - The notes answer must not say notes are stored "locally" or "on your device": they are saved to the visitor's account (Subphase 1.5), encrypted in the browser first (Subphase 1.6). Only the Gemini key is browser-only.
   - Any claim that "we cannot read your notes" must appear together with the fact that a lost passphrase cannot be reset. Do not publish the claim before Subphase 1.6 is built and has passed its checks.

### Guardrails & Non-Negotiables
- Every form control must meet `44px` minimum touch target on mobile (`@media (pointer: coarse)`) and ≥ `4.5:1` text contrast.
- Never use manipulative marketing pop-ups or fake countdown timers (violates Brand Pillar 1: *Silent Frame, Heavy Text*).

### Agent Verification Commands (DoD)
```bash
# Confirm self-link is removed and notify form + FAQ section exist
grep -n "notify-form\|id=\"faq\"" /Users/gibdevlite/Desktop/scripture-works/index.html
```
