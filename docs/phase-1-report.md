# Phase 1 report: Accounts

13 December 2026 · Requirements AUTH-01 to AUTH-05 (plus the Phase 0 foundation it stands on)

## 1. What we built (plain language)

You can now create an account on Leloghar. You sign up with an email address or a mobile number and
say whether you are looking for a property or posting one. A 6-digit code goes to that address or
number and you type it in to prove it is yours. Then you log in with your password. If you forget the
password, a code lets you set a new one. After a reset, every other browser is logged out.

Your profile page lets you change your name, your mobile number and whether you want emails and SMS.
Working agents fill a short application; the team approves it later, and nobody can make themselves an
agent or an admin by editing a form.

We also built the foundation the rest of the product needs: the project structure, the database, the
design tokens, the small set of reusable components, the home page search bar, the seed data for Pune,
and the `/design` page that shows every component in every state.

## 2. How it works, step by step

Flow: **a person signs up and verifies their email.**

1. The browser opens `/signup`. `src/app/signup/page.tsx` is a Server Component and renders the client
   form `src/app/signup/signup-form.tsx`.
2. `signup-form.tsx` uses `useActionState(signupAction)`. On submit, the browser posts the form to the
   server action instead of a normal URL.
3. `src/app/actions/auth.ts` → `signupAction` runs on the server. It:
   - rate-limits the IP (5 sign-ups per hour),
   - validates the fields with `signupSchema` from `src/server/auth/validation.ts`,
   - refuses a duplicate email or phone,
   - hashes the password with bcrypt (`src/server/auth/password.ts`),
   - creates the `User` row with role SEEKER or OWNER only,
   - starts a session (`beginSession`) and sets the httpOnly cookie,
   - issues the OTP (`issueOtp`) and redirects to `/verify`.
4. `issueOtp` (`src/server/auth/otp.ts`) checks the send limit (3 per hour), makes a 6-digit code with
   `crypto.randomInt`, stores only `sha256(userId:purpose:code)`, and calls the OTP provider. In
   development the provider is `consoleProvider`, so the code appears in the terminal log.
5. `/verify` shows a masked destination. The code is typed into `verify-form.tsx`, which calls
   `verifyOtpAction`. That compares the hash, counts a wrong guess as an attempt, and after 5 wrong
   guesses kills the code. A correct code is consumed once.
6. The user row gets `emailVerifiedAt` (or `phoneVerifiedAt`), and the browser lands on
   `/account/profile`.

Every later request carries the cookie. `getCurrentUser()` (`src/server/auth/session.ts`) reads it,
hashes the token, looks up the `Session` row, checks the expiry and the account status, and returns the
user. `requireUser()` is the gate the protected pages and actions call.

## 3. Files and folders added or changed

| Path | What it does | Why there |
| --- | --- | --- |
| `docker-compose.yml` | Postgres 16 on host port 5433 | One command to start the database |
| `prisma/schema.prisma` | All tables: taxonomy, User, Session, OtpCode, AgentApplication, RateLimitHit | One readable schema is the source of the database |
| `prisma/migrations/20261213063731_init_accounts/` | The first migration | Every machine gets the same tables |
| `prisma/seed.ts` | Pune: 25 localities, 7 property types, 30 amenities | Realistic data, no lorem ipsum |
| `src/config/site.ts` | Product name, city, currency | One place for decisions that may change |
| `src/server/db.ts` | Shared Prisma client | Avoids a new pool on every reload |
| `src/server/auth/password.ts` | bcrypt hash and compare | Passwords are never stored |
| `src/server/auth/session-core.ts` | Token, session row, resolve, end | Session logic without browser code |
| `src/server/auth/session.ts` | Cookie read and write | The browser half of sessions |
| `src/server/auth/constants.ts` | Cookie name and lifetime | Edge-safe: no Node imports |
| `src/server/auth/otp.ts` | Issue and verify codes | One place for the OTP rules |
| `src/server/auth/rate-limit.ts` | Sliding-window counter | Login, OTP and sign-up limits |
| `src/server/auth/ticket.ts` | Signed 15-minute reset ticket | Proves the OTP step without a session |
| `src/server/auth/validation.ts` | Zod schemas for every form | The form and the server share one rule set |
| `src/server/auth/require.ts` | `requireUser`, `isAllowedRole`, `assertOwner` | The gate every protected page calls |
| `src/server/otp/provider.ts` | Console and HTTP providers | Change provider with one env var |
| `src/app/actions/auth.ts` | Sign-up, verify, resend, login, logout, reset, profile, agent | Server actions for accounts |
| `src/app/signup`, `login`, `verify`, `forgot-password`, `reset-password` | The account screens | One folder per URL |
| `src/app/account/profile` | Profile view and form | Protected area |
| `src/app/apply-agent` | Agent application form | Creates a request for an admin |
| `src/app/design` | Component gallery | Check the kit after any change |
| `src/app/page.tsx` | Home with Buy/Rent search bar | The product starts with search |
| `src/components/ui/*` | Button, Input, Select, Checkbox, Card, Badge, Modal, Toast, Pagination, EmptyState, Skeleton | Reuse, not redesign |
| `src/components/site-header.tsx` | Logo, nav, logged-in state | Shows the session without client code |
| `src/proxy.ts` | Cookie check for `/account/*` | Fast early redirect; not the real check |
| `tests/auth.test.ts`, `tests/setup.ts` | 24 tests | Prove the security rules |
| `.env.example`, `docs/*`, `.github/workflows/ci.yml` | Config, learning notes, CI | Work without secrets in the repo |

## 4. Database changes

Migration: `20261213063731_init_accounts`.

| Table | Holds |
| --- | --- |
| `City`, `Locality` | Pune and its 25 localities; localities belong to a city |
| `PropertyType`, `Amenity` | Controlled lists for later forms and filters |
| `User` | Name, email, phone, password hash, role, status, verified dates, notification flags, failed logins, lock time |
| `Session` | One row per logged-in browser: token hash, user, expiry, last used, IP, browser |
| `OtpCode` | Purpose, channel, destination, code hash, attempts, expiry, consumed time |
| `AgentApplication` | Agency name, note, status, reviewer, reason |
| `RateLimitHit` | One row per counted action, grouped by a string bucket |

Relations: `User 1—* Session`, `User 1—* OtpCode`, `User 1—* AgentApplication`,
`City 1—* Locality`.

`email` and `phone` are unique but nullable, because an account needs one of them, not both.

## 5. Concepts you learned

**Session.** A session is a row that says "this browser is user X until date Y". The browser holds a
random token in an httpOnly cookie; the database holds only `sha256(token)`.
```ts
const { token } = await startSession(user.id);   // token -> cookie
const user = await resolveSession(cookieValue);  // hash -> session row -> user
```
Common mistake: trusting a user id sent from the browser instead of the session.

**Password hash.** bcrypt turns `"correct-horse-42"` into a long string that cannot be reversed.
```ts
const hash = await hashPassword(plain);          // stored
await verifyPassword(plain, hash);               // true or false
```
Common mistake: encrypting instead of hashing, then being able to read every password.

**OTP.** A short code that works once, for one purpose, for a short time. We hash it so a database
dump does not hand over live codes.
```ts
const { devCode } = await issueOtp({ userId, purpose: "SIGNUP", channel: "EMAIL", destination });
await verifyOtp({ userId, purpose: "SIGNUP", code: typed });
```
Common mistake: comparing with `===` on a stored plain code and never counting attempts.

**Rate limit.** Count the actions in the last N minutes; refuse when the count reaches the cap.
```ts
const { allowed, retryAfterSeconds } = await consumeRateLimit(`login-ip:${ip}`, 20, 15 * 60_000);
```
Common mistake: limiting by cookie, which the attacker simply deletes.

**Lockout.** Five wrong passwords lock the account for 15 minutes. This is per account, not per IP, so
a botnet cannot spread the guesses.

**Middleware / proxy.** Code that runs before the page, at the edge, with no database access. Ours only
checks that a cookie exists.
```ts
if (!request.cookies.get(SESSION_COOKIE)) redirect to /login?next=...
```
Common mistake: believing middleware is access control. It is a shortcut; `requireUser()` is the check.

**Server action.** A function the browser can call as a form submit, running on the server. It is a
public endpoint: validate everything again.

**Migration.** A saved SQL change, applied once and recorded in `_prisma_migrations`, so a teammate's
database ends identical to yours.

**Signed ticket (HMAC).** Our reset cookie is `userId.expiry.signature`. Change any character and the
signature no longer matches, so the browser cannot choose whose password it resets.

## 6. Decisions and trade-offs

| Decision | Why | Alternative we did not take |
| --- | --- | --- |
| Own session + OTP code, not Auth.js | Fewer moving parts while learning, and full control of the lockout rules | Auth.js with a Prisma adapter |
| Postgres on host port 5433 | Avoids a clash with any local Postgres on 5432 | Default 5432 |
| A session starts at sign-up, before verification | The verify page can then read the user from the cookie | A separate "pending signup" token |
| Password reset needs the OTP channel on file | No email field to trust from the browser | Email link with a token |
| `reset` kills all sessions | A stolen password must stop working everywhere | Keep the current session only |
| Changing the phone clears its verified flag | A verified badge must state a check that really happened | Keep the old flag |
| Duplicate email or phone is refused before OTP | Clear message, no half-made accounts | Allow and merge later |
| Agent application stored, approved later | ADM-07/agent approval is Phase 3 | Approve on the spot |
| Rate limits in a table, not memory | Survives restarts and works across servers | In-memory map |
| OTP codes printed in the terminal in development | No SMS cost while building | Real provider from day one |

SRS defaults used: 60-day validity, "Phone verified" as the only badge, guests cannot enquire, launch
free. None of these affect Phase 1 yet.

## 7. Security and privacy notes

What protects this phase's data, and what an attacker would try:

- **Password theft from the database.** Passwords are bcrypt hashes with cost 12. A stolen dump gives
  slow, expensive guesses, not passwords.
- **Session theft.** The cookie is httpOnly (no page script can read it), SameSite=Lax, and `secure` in
  production. The token is random and only its hash is stored.
- **Session reuse after a reset.** `endAllSessions` deletes every row for that user.
- **Fake login page redirect.** `safeNext()` accepts only paths that start with `/` and not `//`.
- **Account discovery.** Login says "Email or password is not correct" either way, and does the same
  bcrypt work when the account does not exist. Password reset gives the same answer for unknown
  accounts.
- **Role escalation.** `accountType` is validated against `SEEKER`/`OWNER` only. `AGENT` fails
  validation, and the database default is SEEKER. Tests prove an agent application leaves the role alone.
- **Brute force.** 20 login attempts per IP per 15 minutes; 5 wrong passwords lock the account; 3 OTP
  sends per hour; 5 OTP guesses per code.
- **Code guessing.** A 6-digit code has 1,000,000 possibilities and dies after 5 wrong tries in 10
  minutes.
- **Cookie forgery on protected pages.** The proxy sees a cookie; `requireUser()` still verifies it
  against the database.
- **Secrets.** `.env` is git-ignored; `.env.example` lists names only.

Not done yet: CSRF tokens (Server Actions plus SameSite handle the common case), a second factor for
admins (Phase 3), account closure with cooling-off (Phase 8), and legal review of the terms text.

## 8. How to run and test it

```bash
docker compose up -d
npm run dev        # http://127.0.0.1:3000
```

Codes are printed in that terminal as `[OTP:console] ... code=123456`.

Manual checklist:

| Step | What to do | What you should see |
| --- | --- | --- |
| 1 | `/signup`, choose "Looking to buy or rent", email, password of 8+ characters, tick terms | Redirect to `/verify`, code in the terminal |
| 2 | Type a wrong 6-digit code | "That code is not correct." and the field stays filled |
| 3 | Type the real code | `/account/profile` with "Account verified." and a Verified badge |
| 4 | Log out from the header, then log in with the same email and password | `/account/profile` again |
| 5 | Log out, open `/account/profile` | Redirect to `/login?next=/account/profile` |
| 6 | Log in with a wrong password 5 times | Third-to-fifth message says the account is locked for 15 minutes |
| 7 | `/forgot-password`, enter the email, read the terminal code, set a new password | Logged in, "Password changed"; other browsers are logged out |
| 8 | Sign up again with a phone number, choose "Selling or renting out" | Same flow; profile shows role "Owner" |
| 9 | `/apply-agent` as an owner | "Application sent"; profile shows "Agent application in review"; role stays Owner |
| 10 | `/design` at 360 px and 1280 px | Every component visible, nothing overflows sideways |

Automated: `npm run test` → 24 tests (password, OTP, sessions, rate limits, roles, ticket, validation).

## 9. Results

| Check | Result |
| --- | --- |
| `npm run lint` | 0 errors, 0 warnings |
| `npm run typecheck` | Pass (`tsc --noEmit`, strict) |
| `npm run test` | 24 passed, 0 failed (Vitest, ~5 s) |
| `npm run build` | Pass, 12 routes, all dynamic |
| Dev server | Starts; `/`, `/signup`, `/login`, `/design`, `/post`, `/search`, `/verify`, `/account/profile` answer 200 |
| Browser walk-through | Done in the Chromium panel: owner sign-up went to `/verify`, a wrong code showed "That code is not correct.", the right code verified the account, log out worked, `/account/profile` redirected to `/login?next=...`, a wrong password showed the error with the email kept, the right password returned to the profile, and password reset ended on `?reset=1` |
| 360 px check | No sideways scroll on `/design` and `/signup` |

Demo accounts created during that walk (local database only):

| Email | Password | Role |
| --- | --- | --- |
| `rohit.owner@example.com` | `newpass2026` (after the reset test) | Owner, verified |
| `asha.test@example.com` | `punehome2026` | Seeker, not verified yet |

Delete them any time with `npx prisma studio`, or leave them for the Phase 2 tests.

## 10. Known gaps and next phase

- `/search` and `/post` are placeholders; real search is Phase 4, posting is Phase 2.
- No admin area and no way to review an agent application yet (Phase 3).
- No first admin user. Phase 3 adds `scripts/create-admin.ts`.
- `Listing`, `ListingPhoto` and the nine-state lifecycle do not exist yet.
- No staging deploy, no remote repository, so CI has not run.
- Phase 2 builds listings on top of: `requireUser()`, the `User` model, the city/locality taxonomy, the
  UI kit, and the ownership helper `assertOwner()`.

## 11. Quiz yourself

1. Why does the database store a hash of the session token instead of the token?
2. A user types the right OTP for the wrong purpose (reset code on the sign-up page). Why does it fail?
3. Which check stops a logged-in seeker from opening an admin page, and where does it run?
4. What happens to the verified badge when a user changes their mobile number, and why?
5. After a password reset, why is the user logged out of every other browser?

Answers:

1. A stolen database dump would otherwise let the thief log in as anyone. Hashes cannot be turned back
   into cookies, so a stolen row is useless.
2. The hash includes the purpose (`sha256(userId:purpose:code)`), and `verifyOtp` looks for an unused
   code with that exact purpose. A reset code is not found.
3. `requireUser(role)` → `isAllowedRole` runs inside the page or server action, on the server, using the
   session row. The proxy only checks that a cookie exists.
4. It is cleared (`phoneVerifiedAt: null`). A "verified" badge must describe a check that was really
   done on the current number.
5. `endAllSessions(userId)` deletes every session row for that user, so old cookies resolve to nothing.

## 12. Glossary additions

Session, session token, httpOnly cookie, bcrypt, salt, OTP, rate limit, sliding window, lockout,
enumeration attack, timing attack, open redirect, HMAC, ticket, RBAC, ownership check,
environment variable, migration, seed, index, enum, transaction, container, Docker Compose, proxy.
All defined in `docs/glossary.md`.
