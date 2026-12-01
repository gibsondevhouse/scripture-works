# Phase 6: Verification, Demo Collateral & Production Launch

## 1. Executive Summary (For the Project Manager)

### What We Are Building & Why It Matters
With all five product pillars built—the hardened landing page, the 10-translation database, the 3-pane synchronized reader & word-diff drawer, the cover-to-cover reading plans & study tracker, the Scripture Echoes Gantt/Family-Tree visualizers, and the optional BYOK Gemini engine—Phase 6 brings `scripture.works` across the finish line into public launch:
1. **End-to-End Quality, Keyboard & Accessibility Certification:** We test every single workflow from start to finish using only a keyboard, verify mobile and desktop layouts, and re-run our automated design and accessibility audit to ensure zero high-priority defects exist.
2. **The 60-Second Operational Demo & Google Drive Collateral:** Our architecture specification calls for a crisp 60-second showcase demonstration comparing `BSB vs. KJV vs. YLT vs. Hebrew WLC / Greek TR`. We also populate the two currently empty folders in your **Scripture Workspace** Google Drive (`01 - Product & Strategy` and `04 - Pitch & Outreach`) with the launch runbook, demo script, and announcement copy.
3. **Production Deployment, DNS & SSL Cutover (`https://scripture.works`):** We provision the production database, run the deterministic 10-file Bible seeder, deploy the SvelteKit application, and verify live HTTPS, social preview cards (`og-image.png`), and fast page loads on `https://scripture.works`.

### Subphases in Phase 6
1. **[Subphase 6.1: End-to-End QA, Keyboard-Only Audit & Accessibility Certification](./subphase-6.1-e2e-qa-and-accessibility-audit/README.md)**
2. **[Subphase 6.2: 60-Second Operational Demo Capture & Google Drive Collateral Population](./subphase-6.2-operational-demo-and-drive-collateral/README.md)**
3. **[Subphase 6.3: Production Infrastructure, Database Seeding, DNS & SSL Cutover](./subphase-6.3-production-infrastructure-dns-and-ssl-cutover/README.md)**

---

## 2. Phase 6 Final Launch Gate (PM Sign-Off Checklist)

Before declaring `scripture.works` v1 officially launched, the Project Manager can verify:
- [ ] All automated test suites, type checks, and accessibility/contrast checks pass with zero errors.
- [ ] Every core workflow (jumping via `⌘K`, comparing 3 columns, toggling Hebrew *niqqud*, inspecting word diffs, completing a reading plan chapter, running Zero-Guilt Rebalance, tagging a study passage, exploring the Echoes Gantt/Family-Tree, and querying Gemini BYOK) works seamlessly without touching the mouse.
- [ ] The 60-second operational demo and launch documents are uploaded to the Google Drive `01 - Product & Strategy` and `04 - Pitch & Outreach` folders.
- [ ] Visiting `https://scripture.works` loads over secure HTTPS with all 10 translations, cross-reference echoes, brand SVGs, and the 1200×630 Open Graph preview image live.

---

## 3. Build Status (2026-11-27)

**Done ahead of schedule (security, quality & error-handling foundations):**
- **Strict CSP (`PS-8`):** `vite.config.ts` configures SvelteKit nonce-based CSP (`default-src 'self'`, `script-src 'self'`, `font-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, announcer hash only), verified by `src/lib/csp/csp.spec.ts`.
- **Security Headers & Rate Limiting (`PS-9`, `PS-16`):** `src/hooks.server.ts` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Strict-Transport-Security` (in prod), and rate-limits `/api/*` via `src/lib/server/rate-limit.ts`.
- **Least-Privilege DB Roles (`PS-20`):** `db/migrations/002_roles.sql` creates `sw_app_read` and `sw_app_write` and revokes `schema_migrations` access, verified by `src/lib/server/db-roles.spec.ts` and `db-write.spec.ts`.
- **Calm Error Page & Tooling:** `src/routes/+error.svelte`, Prettier, ESLint, `svelte-check`, and 77 Vitest unit tests are in place and passing.

**Remaining in Phase 6 (updated 2026-11-30):**
- **6.1:** Automated end-to-end, privacy and accessibility checks are built and passing (see the [6.1 Build Notes](./subphase-6.1-e2e-qa-and-accessibility-audit/README.md)). The manual items listed there remain.
- **6.2:** See the [6.2 README](./subphase-6.2-operational-demo-and-drive-collateral/README.md).
- **6.3:** See the [6.3 README](./subphase-6.3-production-infrastructure-dns-and-ssl-cutover/README.md).
