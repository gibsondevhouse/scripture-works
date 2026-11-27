# Auth Library Check — Better Auth 1.7.28

**Date:** 2026-11-27  
**Subphase:** 1.5 (Build Plan, Step 2)  
**Verdict:** **GO** — `better-auth@1.7.28` satisfies every requirement in the Privacy & Security Standard (`PS-4`, `PS-14`, `PS-17`, `PS-30`, `PS-31`) when configured as below.

## Checklist

1. **Google sign-in by redirect, minimal scopes, verified email only (PS-17):**
   - `socialProviders.google` defaults to `['email', 'profile', 'openid']` and does not request `accessType: 'offline'`.
   - `google.mjs` maps `user.email_verified` to `emailVerified`. A `databaseHooks.user.create.before` guard rejects any Google sign-in where `emailVerified !== true`.
   - Redirect flow only; no Google One Tap or third-party `<script>` is loaded (PS-7, PS-8).

2. **Email one-time code (PS-31):**
   - `emailOTP` plugin supports `otpLength: 6`, `expiresIn: 600` (10 minutes), `allowedAttempts: 5`, `storeOTP: 'hashed'` (SHA-256 hash stored in `verification`), `disableSignUp: false`.
   - Codes are single-use (deleted on successful verification and invalidated once attempts reach 5).

3. **Account linking for the same verified email:**
   - `account.accountLinking` supports `{ enabled: true, trustedProviders: ['google', 'email-otp'], requireLocalEmailVerified: true }`.
   - Both Google (with `email_verified: true`) and `email-otp` mark `emailVerified: true`, so signing in with either method for the same normalized email resolves to the same `user` row.

4. **Database sessions & cookie flags (PS-14):**
   - Sessions are stored in the PostgreSQL `session` table and can be revoked individually or via `ON DELETE CASCADE` when the user is deleted.
   - Cookie flags: `HttpOnly`, `SameSite=Lax`, and `Secure` in production.

5. **Data minimisation (PS-4):**
   - `advanced.ipAddress.disableIpTracking: true` disables IP tracking.
   - `databaseHooks.session.create.before` clears `ipAddress` and `userAgent` to `null`.
   - `databaseHooks.account.create.before` and `databaseHooks.account.update.before` clear `accessToken`, `refreshToken`, `idToken`, `accessTokenExpiresAt`, and `refreshTokenExpiresAt` to `null`.
   - Only `user.id`, `user.email`, `user.name` (from Google), and `account.accountId` (provider subject id) are persisted.

6. **Existing `pg` pool & plain SQL migrations:**
   - `database: writer()` accepts our existing `pg.Pool` from `src/lib/server/db-write.ts`.
   - `getMigrations()` from `better-auth/db` emits plain PostgreSQL DDL, committed once in `db/migrations/004_accounts.sql`.

7. **Identical responses & timing for known/unknown emails (PS-31):**
   - `/login` form actions and `sendVerificationOTP` return the exact same response (`{ success: true }` / same UI state) regardless of whether the address already exists.

8. **Browser binding for email OTP:**
   - `/login` sets a short-lived `HttpOnly`, `SameSite=Lax` cookie (`sw_otp_pending`, 10-minute maxAge) when requesting a code and verifies it when the 6-digit code is submitted.
