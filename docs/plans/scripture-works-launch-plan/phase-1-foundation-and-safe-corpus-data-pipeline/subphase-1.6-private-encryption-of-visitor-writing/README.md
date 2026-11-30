# Subphase 1.6: Private Encryption of Everything a Visitor Writes

**Phase:** Phase 1 — Foundation, SvelteKit 5 Scaffold & Safe-Corpus Data Pipeline  
**Status:** Done (2026-11-30) — `db/migrations/005_encrypted_content.sql`, client-side WebCrypto key derivation & envelope encryption (`src/lib/crypto/*`), `src/lib/server/vault.ts`, `src/lib/stores/vault.svelte.ts`, `/api/vault`, and passphrase/unlock/locked UI panels (`src/lib/components/vault/*`) are implemented and tested.  
**Governing standard:** [Privacy & Security Standard](../../privacy-and-security-standard/README.md) — rules `PS-24` to `PS-29` are implemented here  
**Prerequisites:** Subphase 1.5 (accounts)  
**Unlocks:** Phase 3 (plans, tracking, notes) and Subphase 5.3 (saving AI insights as notes)

---

## 1. Project Manager Guide (No-Code Overview)

### What We Are Building & Why It Matters
By PM decision (2026-11-25), a visitor's notes must be unreadable even to the people who run `scripture.works`. This subphase makes that true: everything a visitor types is scrambled inside their own browser before it is sent, using a key that only they hold. The server stores the scrambled text and has no way to unscramble it.

### How It Works for a Visitor
1. **First time they save something**, they choose a **notes passphrase**. This is separate from Google sign-in: Google proves who they are, the passphrase locks what they write.
2. They are shown a **recovery code** once and asked to keep it somewhere safe.
3. From then on, saving and reading feels normal on that device.
4. **On a new device**, after signing in with Google they enter the passphrase once to unlock their notes there.
5. Signing out locks the notes on that device again.

### Decisions Recorded in This Subphase

| Topic | Choice | Status |
| :-- | :-- | :-- |
| Can the site operator read visitors' notes? | No. Notes are encrypted in the visitor's browser before they are saved. | **Decided by PM, 2026-11-25** |
| What exactly is encrypted? | Every piece of free text a visitor types: note text, tags, and reading-plan titles — and the comment on a highlight if highlights are added. | Default — awaiting PM confirmation |
| What stays readable to the server? | Structured choices the app must compute with: which passage a note or tracking entry is attached to, status, priority, dates, the reading-plan schedule and progress, and the size of each encrypted item. | Default — awaiting PM confirmation |
| How is the key protected? | By a passphrase the visitor chooses, plus a one-time recovery code. | Default — awaiting PM confirmation |
| What if a visitor forgets the passphrase and loses the recovery code? | Their encrypted writing is gone for good. Nobody, including you, can recover it. They can start again with an empty set of notes. | Unavoidable consequence of the decision above |

### What This Costs
- **You cannot rescue a visitor who loses both their passphrase and their recovery code.** There is no reset. The product must say so plainly before the visitor sets a passphrase.
- **Visitors have a second secret to remember.** The first save takes one extra step.
- **Some features move into the browser.** Filtering the Study Queue by tag and exporting notes happen on the visitor's device, because the server can no longer read tags or note text.
- **This is the hardest part of the product to get right.** A mistake in this subphase can silently make notes readable or permanently lost. An independent review of the finished implementation is on the release checklist.

### What Encryption Does Not Protect Against
State these on the privacy page (they are the "Honest Limits" in the Privacy & Security Standard):
- It protects stored data: the database, the backups, hosting staff, and anyone who obtains a copy of either. It does not protect against the site's own program being changed to misbehave, because the encryption program is delivered by the site on each visit.
- The server can still see *that* a visitor wrote something, on which passage, when, and roughly how long it is.
- Anything a visitor chooses to send to Gemini goes to Google in readable form.

### PM Acceptance & Sign-Off Checklist
- [ ] Save a note containing an unusual phrase. Ask for a search of the raw database for that phrase: it is not found.
- [ ] Sign in on a second device: the notes show as locked until the passphrase is entered, then appear.
- [ ] Enter a wrong passphrase: a calm message, and nothing is revealed.
- [ ] Use the recovery code to set a new passphrase: the existing notes are still there.
- [ ] Sign out and back in: the notes are locked until the passphrase is entered again.
- [ ] Before setting a passphrase, the screen clearly says that a lost passphrase and recovery code cannot be recovered by anyone.

---

## 2. Coding Agent Specification & Technical Blueprint

### Authoritative Spec Citations
- **PM decision, 2026-11-25:** visitors' notes are encrypted so that the site operator cannot read them. This supersedes the plain-text `markdown_body`, `tags`, and `title` columns in `v1 UI/UX Specification (Solo Bible Workspace)` — Section 8. The Google Drive specifications have not been updated.
- **Privacy & Security Standard** — PS-24 to PS-29 (this subphase), PS-5 (logs), PS-7 and PS-8 (no third-party code), PS-11 (size caps), PS-12 (sanitise after decrypting).
- **Brand Identity — scripture.works** — Pillar 1: the passphrase and unlock steps are inline panels, never pop-ups or repeated prompts.

### Target Files to Create / Modify
- `src/lib/crypto/envelope.ts` (encrypt and decrypt one field to and from the envelope format below)
- `src/lib/crypto/keys.ts` (create the data key, derive wrapping keys, wrap and unwrap, change passphrase, recover)
- `src/lib/crypto/key-store.ts` (holds the unlocked, non-extractable data key for this device in IndexedDB; cleared on lock and sign-out)
- `src/lib/crypto/envelope.test.ts` & `src/lib/crypto/keys.test.ts`
- `src/lib/stores/vault.svelte.ts` (Svelte 5 Runes store: `'no-key' | 'locked' | 'unlocked'`)
- `src/lib/components/vault/SetPassphrasePanel.svelte` (first-save setup, with the no-recovery warning and the recovery code shown once)
- `src/lib/components/vault/UnlockPanel.svelte` (inline unlock; also offers "use recovery code")
- `src/lib/components/vault/LockedPlaceholder.svelte` (shown in place of any encrypted text while locked)
- `src/routes/api/vault/+server.ts` (`GET` the signed-in visitor's wrapped key record; `PUT` create or replace it — owner only)
- `src/routes/account/+page.svelte` (add: change passphrase, lock this device, erase encrypted data and start over)
- `db/migrations/003_encrypted_content.sql`

### Technical Implementation Details
1. **Keys:**
   - **Data key:** one AES-256-GCM key per visitor, generated in the browser with the Web Crypto API.
   - **Passphrase wrapping key:** derived in the browser with PBKDF2-HMAC-SHA-256, at least 600,000 iterations, 16-byte random salt. Minimum passphrase length 12 characters.
   - **Recovery code:** 256 random bits generated in the browser, shown once in grouped characters. Its wrapping key is derived with HKDF-SHA-256.
   - The data key is wrapped twice (once under each wrapping key) with AES-256-GCM. Only the two wrapped copies, the salts, and the derivation parameters are sent to the server.
   - After unlocking, import the data key as **non-extractable** and keep it in IndexedDB for this device until the visitor locks or signs out.
   - Changing the passphrase re-wraps the data key; it does not re-encrypt any content.
2. **Field Envelope:**
   - Format: `sw1.<base64url IV>.<base64url ciphertext and tag>`.
   - AES-256-GCM, a fresh random 96-bit IV for every encryption, never reused.
   - Additional authenticated data: `<user id>|<table>|<row id>|<field>`, so ciphertext copied to another row or another visitor fails to decrypt. Row ids are therefore generated in the browser (`crypto.randomUUID()`), validated by the server, and still owner-scoped.
3. **Migration `db/migrations/003_encrypted_content.sql`:**
   ```sql
   -- One wrapped-key record per visitor. The server can store it but cannot open it.
   -- As in 002_accounts.sql, the user_id type and referenced table must match the generated auth schema.
   CREATE TABLE IF NOT EXISTS user_keys (
       user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
       kdf_algorithm TEXT NOT NULL,            -- 'PBKDF2-HMAC-SHA-256'
       kdf_iterations INT NOT NULL,
       kdf_salt TEXT NOT NULL,                 -- base64url
       wrapped_key_passphrase TEXT NOT NULL,   -- envelope
       recovery_salt TEXT NOT NULL,            -- base64url
       wrapped_key_recovery TEXT NOT NULL,     -- envelope
       key_version INT NOT NULL DEFAULT 1,
       created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
       updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   );

   -- Free text becomes ciphertext. The plain-text columns are removed, not kept alongside.
   ALTER TABLE study_notes      DROP COLUMN IF EXISTS markdown_body;
   ALTER TABLE study_notes      ADD COLUMN IF NOT EXISTS body_enc TEXT NOT NULL;

   ALTER TABLE passage_tracking DROP COLUMN IF EXISTS tags;      -- also removes idx_passage_tracking_tags
   ALTER TABLE passage_tracking ADD COLUMN IF NOT EXISTS tags_enc TEXT;

   ALTER TABLE reading_plans    DROP COLUMN IF EXISTS title;
   ALTER TABLE reading_plans    ADD COLUMN IF NOT EXISTS title_enc TEXT NOT NULL;
   ```
   - Apply before any workspace rows exist. If these tables already contain rows, stop and ask the PM; dropping the columns would destroy that text.
4. **Server Behaviour:**
   - The server stores and returns envelopes unchanged. It never parses, searches, appends to, renders, or exports visitor text.
   - Validate that each encrypted field is a well-formed `sw1.` envelope and within its size cap (PS-11). The cap is on ciphertext length, since the server cannot see the text.
   - `/api/vault` returns the wrapped-key record only to its owner and is rate limited (PS-16).
   - No page server-renders visitor text.
5. **Browser Behaviour:**
   - **No key yet:** the first attempt to save shows `SetPassphrasePanel` inline, then completes the save.
   - **Locked:** encrypted fields show `LockedPlaceholder`; `UnlockPanel` appears inline where the content would be. Reading plans and tracking keep working while locked, because their structured fields are not encrypted.
   - **Unlocked:** fields are decrypted after loading and encrypted before every save, including auto-save.
   - Sign-out and "Lock this device" delete the stored key from IndexedDB.
   - "Erase encrypted data and start over" deletes the visitor's notes, tags, and plan titles and their key record after an explicit confirmation, so a visitor who has lost both secrets can continue with an empty workspace.

### Guardrails & Non-Negotiables
- **NEVER** send the passphrase, the recovery code, a derived wrapping key, or the unwrapped data key to the server, and never place them in a URL, a cookie, `localStorage`, a log, or an error report (PS-25).
- **NEVER** keep a plain-text copy of an encrypted field in the database, in a server log, or in `localStorage` (PS-24, PS-28).
- **NEVER** build an operator reset, a key escrow, or a "remind me of my passphrase" feature (PS-27).
- **NEVER** write a cipher by hand or add a third-party cryptography library without PM approval. Use the browser's Web Crypto API (PS-26).
- **NEVER** reuse an IV, and never omit the additional authenticated data.
- Decrypted text is sanitised before it is displayed (PS-12).
- The no-recovery warning is shown before the passphrase is set, in plain words, and the recovery code must be acknowledged before setup completes.
- A new free-text field added in any later subphase is encrypted the same way before it merges (PS-24).

### Agent Verification Commands (DoD)
```bash
npm run db:migrate && npm test -- src/lib/crypto && npm run check
```
The crypto tests must prove: a round trip returns the original text; a wrong passphrase fails without revealing anything; the recovery code unwraps the same data key; changing the passphrase leaves existing envelopes readable; an envelope moved to a different row id, field, or user id fails to decrypt; two encryptions of the same text produce different envelopes.
