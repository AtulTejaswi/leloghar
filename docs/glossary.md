# Glossary

One line per term. Newest terms at the bottom of each group.

## Stack

| Term | Meaning |
| --- | --- |
| Next.js App Router | The framework that serves our pages. `src/app/<folder>/page.tsx` becomes a URL. |
| Server Component | A page part that runs on the server only. It can read the database; it ships no JavaScript to the browser. |
| Client Component | A file starting with `"use client"`. It runs in the browser and can use state, clicks and forms that update without a reload. |
| Server Action | A function marked `"use server"` that the browser calls like a form submit. It runs on the server, so it can trust nothing but validates everything. |
| Route | One URL in the app, defined by a folder under `src/app`. |
| Proxy (middleware) | Code that runs before a page for matching URLs. Next 16 renamed `middleware.ts` to `proxy.ts`. |
| Tailwind CSS | Utility classes (`px-4`, `border-line`) that become CSS at build time. |
| Design token | A named value (`--color-brand`) used everywhere instead of a raw hex code. |
| TypeScript | JavaScript with type checking. `npm run typecheck` reports mistakes before the app runs. |
| Turbopack | The bundler Next 16 uses to build the app. |

## Database

| Term | Meaning |
| --- | --- |
| PostgreSQL | The relational database that holds users, sessions, listings, enquiries and audit rows. |
| Prisma | The library that turns `schema.prisma` into a typed client and SQL. |
| Migration | A saved SQL change to the database. It is applied once and recorded, so every machine ends with the same tables. |
| Seed | Sample but realistic starting data, such as the 25 Pune localities. |
| Relation | A link between tables, for example a session row points to one user row. |
| Index | A lookup structure that makes a filter fast, like the index at the back of a book. |
| Enum | A column that accepts only a fixed list of values, for example `SEEKER`, `OWNER`, `AGENT`, `ADMIN`. |
| Transaction | Several database writes that succeed or fail together. |
| Docker Compose | A file that starts a container (here: Postgres) with one command. |
| Container | A small, isolated copy of a program with its own network and disk. |
| cuid | A short random string used as an id, so ids are not guessable counters. |

## Accounts and security

| Term | Meaning |
| --- | --- |
| Hash (password) | A one-way scramble. We store the hash and can only compare, never read the password back. |
| bcrypt | The slow hashing function we use, with a cost factor that makes guessing expensive. |
| Salt | Random data added before hashing so two equal passwords produce different hashes. |
| Session | A row in the database that says "this browser is logged in as this user until this date". |
| Session token | The random string in the cookie. The database stores only its hash. |
| httpOnly cookie | A cookie that page JavaScript cannot read. It blocks the usual session-theft trick. |
| SameSite | A cookie rule that stops another site from sending our cookie with its own form posts. |
| OTP | One-time password: 6 digits, valid once, for a short time. |
| Rate limit | A cap on attempts in a time window, for example 3 OTP sends per hour. |
| Sliding window | A window that moves with the clock, so the limit is always about the last N minutes. |
| Lockout | A temporary block after too many wrong passwords. |
| Enumeration attack | Trying to learn which emails or phone numbers have accounts. Our messages stay the same either way. |
| Timing attack | Guessing from how long a reply takes. We do the same work for unknown accounts. |
| Open redirect | A login that sends the user to any URL, which attackers abuse. We accept only paths that start with `/`. |
| HMAC | A signature made with a secret key, used to prove a value came from us. Our reset ticket uses it. |
| Ticket | A short-lived signed value. Ours proves that this browser passed the OTP step of a password reset. |
| CSRF | Another site making the browser send a logged-in request. `SameSite=Lax` plus Server Actions protect us. |
| RBAC | Role-based access control: the server checks the user's role before it acts. |
| Ownership check | Proving the user owns the row they are reading or changing. We answer 404, not 403, so existence stays secret. |
| Environment variable | A value passed to the app from `.env`, such as a database URL or a secret key. |
| `.env.example` | A committed list of every variable the app needs, with no real secrets. |

## Listings and storage

| Term | Meaning |
| --- | --- |
| State machine | A rule set that allows only listed moves between states, for example DRAFT to PENDING_REVIEW. |
| Transition table | The list of allowed moves, with the actor and any required reason. Ours is `TRANSITIONS`. |
| Actor | Who moves a listing: OWNER, ADMIN or SYSTEM. |
| Guard on write | Putting the old state inside the WHERE clause, so a lost race writes nothing. |
| Material change | A change to price, place, type or area that sends a live listing back to review. |
| Draft-friendly column | A required field that may be empty while the listing is still a draft. |
| Autosave | Saving without a button press, a short time after typing stops. |
| Debounce | Waiting for a pause before running work, so one save follows many keystrokes. |
| Bucket | A named container in object storage that holds files. |
| Object key | The full path of a file in a bucket, for example `listings/<id>/<photo>-full.webp`. |
| Signed upload link | A temporary URL that allows one upload to one key. |
| Presigned PUT | An HTTP PUT with a signature in the URL, used for the upload above. |
| Immutable key | A name that never changes content, so the browser can cache it for a year. |
| Re-encode | Decoding an image and writing it again, which drops metadata and blocks fake files. |
| EXIF | Data a camera adds to a photo, often including GPS coordinates. |
| WebP | An image format that is much smaller than JPEG at the same quality. |

## Moderation

| Term | Meaning |
| --- | --- |
| Second factor | A second proof of identity besides the password, here a code from a phone app. |
| TOTP | Time-based one-time password: a 6-digit code that changes every 30 seconds. |
| Authenticator app | The phone app that holds the secret and shows the current TOTP code. |
| Base32 | The text form of the secret, so a human can type it into the app. |
| otpauth link | The `otpauth://` address that adds the secret to an app without typing it. |
| Recovery code | A one-time backup code for when the phone is lost. Shown once, then hashed. |
| Replay | Using a code a second time. `lastUsedStep` makes the server refuse it. |
| Audit log | An append-only record of privileged actions: who did what, when. |
| Append-only | Rows can be added and read, never changed or deleted. |
| Status history | One row per listing status change, with actor, time and reason. |
| Moderation queue | The list of listings waiting for a human decision, oldest first. |
| Duplicate hint | A warning that the same owner may have listed the same property twice. A hint, not a rule. |
| Keyset pagination | Paging by "older than the last id I saw" instead of page numbers, so new rows do not shift the pages. |
| Defence in depth | Several independent checks on the same rule, so one bug does not open the door. |

## Process

| Term | Meaning |
| --- | --- |
| Exit check | The by-hand test that proves a phase is done (see `docs/PLAYBOOK.md`, Section 3). |
| Phase report | The written file `docs/phase-N-report.md` that explains what was built and how. |
| CI | Continuous integration: a machine runs lint, `check:kit`, type-check and tests on every push. |
