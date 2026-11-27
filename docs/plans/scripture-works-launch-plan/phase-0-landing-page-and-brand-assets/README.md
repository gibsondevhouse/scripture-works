# Phase 0: Pre-Launch Landing Page Hardening & Brand Asset Completion

## 1. Executive Summary (For the Project Manager)

### What We Are Building & Why It Matters
Right now, `scripture.works` has a single landing page (`index.html`) that looks calm and tasteful, but an automated design critique scored it **15/24 (62% — Acceptable)** because:
1. **Visitors have nothing to do (Priority 0 issue):** There is no signup box, waitlist button, or preview link—and the only link at the bottom of the page just reloads the page itself.
2. **The best proof is buried below the fold (Priority 1 issue):** The interactive Genesis 1:1 side-by-side reader preview is the strongest selling point on the page, yet visitors on laptops and phones have to scroll past repetitive text to see it.
3. **Developer jargon confuses normal readers (Priority 1 issue):** Labels like `he_wlc`, `grc_grctr`, and "BYOK drawer" make sense to software engineers, not Bible readers or pastors. Meanwhile, basic questions ("Is it free?", "Why these 10 translations?", "Where are my notes stored?") go unanswered.
4. **Missing official brand assets:** When someone shares `https://scripture.works` in a text message, Slack, or X/Twitter, no preview image (`og-image.png`) appears, and the official SVG logo files from the Brand Identity document haven't been created yet.

Phase 0 fixes all four issues so the public front door of `scripture.works` is persuasive, trustworthy, and visually complete while the full application is built.

### Subphases in Phase 0
1. **[Subphase 0.1: Brand SVG Marks, Favicons & Social Preview Cards](./subphase-0.1-brand-svg-and-meta-assets/README.md)**
2. **[Subphase 0.2: Hero Restructure & Above-the-Fold Interactive Reader Mock](./subphase-0.2-hero-restructure-and-live-mock/README.md)**
3. **[Subphase 0.3: Actionable Visitor CTA & Plain-English Trust FAQ](./subphase-0.3-actionable-cta-and-trust-faq/README.md)**
4. **[Subphase 0.4: Echoes 4-Lane Figure Upgrade & Brand Token Alignment](./subphase-0.4-echoes-figure-and-token-alignment/README.md)**

---

## 2. Phase 0 Exit Gate (PM Sign-Off Checklist)

Before moving from Phase 0 to Phase 1, the Project Manager can verify:
- [ ] Opening `index.html` on both a laptop and a phone immediately shows the headline, one clear sentence, an action button/signup, and the interactive Genesis 1:1 comparison box without scrolling past walls of text.
- [ ] Every label uses plain human words (`Hebrew · WLC` instead of `he_wlc`, `Vowel points (niqqud)` instead of bare `Niqqud`).
- [ ] The Scripture Echoes chart shows all four promised lanes (**Direct Quote**, **Allusion**, **Thematic Parallel**, and **Fulfillment**).
- [ ] Sharing the link shows a crisp dark-and-gold preview card (`og-image.png`), and the official logo files exist in the project.
- [ ] Re-running the design review tool produces a score of **21/24 or higher** with **zero P0 or P1 issues**.
- [ ] Before the landing page is shown to the public, it contacts no outside address: its fonts are served from the site itself rather than from Google Fonts, and any email it collects is handled as the [Privacy & Security Standard](../privacy-and-security-standard/README.md) requires (PS-6, PS-7). *As of 2026-11-25 `index.html` still loads its fonts from Google.*

---

## 3. Build Status (2026-11-25)

> **Superseded the same day.** After the critique, the PM asked for a landing page that shows real app screens, as Linear's does. The static page described below was moved to `legacy/static-landing/` and replaced by a page built from the app's own components (see the Phase 1 build status). The brand files and fonts from this phase are still in use, now under `static/brand/` and `static/fonts/`.

Phase 0 has been built. It has not yet been through the formal design critique that the exit gate requires, so it is not signed off.

**Done**
- **0.1 Brand assets:** `assets/brand/` holds `logo-mark.svg`, `wordmark-dark.svg`, `favicon.svg`, `apple-touch-icon.png` (180×180), and `og-image.png` (1200×630), with the two PNG build sources in `assets/brand/src/`. The page header and social-preview tags use them.
- **0.2 Hero:** one lede sentence led by the no-streaks promise, the whole Genesis 1:1 reader visible on a 1440×900 screen, human column labels (`Hebrew · WLC`), and the `Vowel points (niqqud)` toggle with a "try it" cue and a 44px touch target.
- **0.3 Copy and answers:** section links in the header, jargon replaced, the self-link removed, and a four-question "Plain answers" section.
- **0.4 Echoes and tokens:** the figure and its phone list show all four relationship lanes in the brand's semantic colours; colours and typefaces follow the Brand Identity specification; `⌘K / Ctrl+K`; palette shown by name, not hex code.
- **Privacy & Security Standard:** fonts are served from `assets/fonts/` (PS-7). The page makes no request to any other site, and its styles and script are separate files (`assets/site.css`, `assets/site.js`) so a strict Content Security Policy needs no inline exceptions (PS-8).

**Held by PM decision**
- **The early-access email form** is built and tested but switched off, because there is nowhere to store an address until the site's own sign-up endpoint exists. The page says so honestly. To switch it on, set `WAITLIST_ENDPOINT` at the top of `assets/site.js` to that same-site address; the privacy page must exist first (PS-6).

**Departures from the written subphases, and why**
- The lede is reworded to lead with the promise, as 0.2's own goal asks, and to avoid the phrase "cross-biblical lineage mapping".
- No "works offline" claim appears. The page says "No AI key required", which is true of a hosted site; see the open question in the master plan.
- The answers do not say "we cannot read your notes" (not to be published until Subphase 1.6 is built) and do not name a Textus Receptus edition (unverified against the source data).
- "Muted Metadata" `#525866` is used only for separators. As text it measures 2.8:1 against the canvas, below the 4.5:1 floor in 0.4.
- The Fulfillment lane uses Matthew 3:1–3, where the Gospel itself presents Isaiah 40:3 as fulfilled.

**Still open**
- Re-run the design critique and confirm 21/24 or higher with no P0 or P1 findings (exit gate).
- `wordmark-dark.svg` sets the name as live text in Inter. Convert it to outlines before using the file where Inter is not installed.
- The page gives no launch date and no price, because neither has been decided.
