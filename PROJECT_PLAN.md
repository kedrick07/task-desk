# Student Task Manager — Project Plan

## Scope and requirements

Build a small, publicly deployed full-stack student task manager for SSE3308. No Firebase, Blaze, paid hosting, card, or cloud billing account. The lecturer allowed a free replacement stack; cloud deployment remains mandatory. This plan covers the verified lab guide (pages 2, 5–10 and 11) and the assignment brief (see "Assignment brief" below). Do not treat optional lab extensions as requirements.

## Assignment brief (checked)

The brief was checked from a text conversion of the poster. It lists no deadline or submission method, so confirm both against the original poster or the lecturer. The brief names React and Firebase; this project uses the lecturer-approved free stack instead. Record the approval (message or email) outside the repo and mention it in the README.

| Brief term | This project's equivalent |
|---|---|
| Firebase Authentication | Supabase Auth |
| Firestore with real-time display | Postgres with private Realtime Broadcast |
| Callable Cloud Functions | `tasks` Edge Function (`create`, `toggle`, `delete`) |
| Firestore Security Rules | Row-level security (RLS) policies and ownership checks in the function |

Rubric (10 marks):

| Component | Marks |
|---|---|
| Authentication (registration, login, logout) | 2 |
| Task data and real-time display | 2 |
| Create, toggle, delete via functions | 3 |
| Security (authentication and ownership checks) | 2 |
| UI: layout, responsiveness, usability | 1 |

Submission and demonstration:

- Submit the source code and a short README with setup and deployment instructions.
- Demonstrate with two different accounts that users cannot see or modify another student's tasks.
- Explain how authentication, the database and the functions work together.

The brief's mockups show stat cards (total, completed, pending), a greeting, a My Tasks heading and an Add Task button, a header on mobile and a sidebar on desktop. They also show an edit icon; title editing is not a stated requirement, so it stays out of scope unless the lecturer asks for it.

## MVP features

| Feature | Acceptance criteria |
|---|---|
| Register and sign in | Email/password, understandable validation and errors; a new account can enter the dashboard using the agreed demo signup policy. |
| Session and logout | Show loading during session restoration; unauthenticated users see the auth screen; reload preserves session; logout clears task state. |
| My Tasks | Show only the current student's tasks, newest first; show pending/completed, loading, empty and retryable error states. |
| Add task | Trim title, require 1–100 characters on server; new task starts pending with server-generated timestamp. |
| Toggle completion | Switch between pending and completed; show confirmed result and disable repeat clicks while saving. |
| Delete task | Ask for confirmation and remove only after success. |
| Live updates | Open two tabs signed into the same account; create, toggle and delete in one and verify the other updates without reloading. |
| User isolation | Student B cannot read or change Student A's tasks; signed-out callers cannot access task data. |
| Public delivery | A fresh browser can load the public HTTPS URL and complete the demo without localhost dependencies. |

Use a responsive single-page UI with labeled fields, keyboard-accessible controls and plain CSS. No router needed unless the poster requires it. Title editing, descriptions, priority, summaries, admin roles, deadlines, reminders and attachments are not baseline; add only if the poster or lecturer requires them. The lab's baseline update operation is completion toggling, not title editing.

## Stack and architecture

- React + Vite + JavaScript; Node LTS and npm for tooling; GitHub for source; VS Code and Copilot for development.
- Cloudflare Pages Free serves the Vite build (`npm run build`, output `dist`, production branch `main`). Use the provided HTTPS URL, not a purchased domain.
- Supabase Free handles email/password Auth, PostgreSQL, Realtime and an Edge Function. No separate Express/FastAPI server.
- Reads: browser queries Postgres with a publishable key and user session. Row-level security (RLS) allows authenticated users to select only rows where `auth.uid() = user_id`. No anonymous reads or browser writes.
- Writes: browser invokes a single `tasks` Edge Function with a user access token. Verify authentication, then dispatch `create`, `toggle`, or `delete`. Use a separate server-only privileged DB client; it bypasses RLS, so every update/delete must scope to both task ID and verified user ID. Never accept a client-supplied owner ID. Keep all secrets outside the frontend.
- Live sync: use a private, per-user Supabase Realtime Broadcast topic authorized only for that user's ID. A database trigger publishes a change signal for insert/update/delete (use the old owner for deletes). Refetch the RLS-protected list on events rather than broadcasting task contents. Refresh after successful local writes and on reconnect; clean up subscriptions on logout and user changes.

## Data and API

`public.tasks`: `id` UUID primary key generated by DB; `user_id` UUID not null referencing `auth.users(id)`; `title` text not null with a trimmed length check of 1–100; `completed` boolean not null default false; `created_at` timestamptz not null default now(). Index `(user_id, created_at)` for dashboard reads. Commit schema, grants, policies and Realtime configuration as migrations.

| Action | Body fields besides `action` | Expected result |
|---|---|---|
| `create` | `title` | Created task; owner comes from verified session. |
| `toggle` | `taskId`, `completed` (desired boolean state) | Updated task; setting desired state makes repeats safe. |
| `delete` | `taskId` | Success only when an owned row was removed. |

Validate JSON, action, UUIDs and field types; use parameterized SDK operations. Return 400 for bad input, 401 for missing/invalid authentication, the same 404 for missing/not-owned tasks, and a generic 500 for unexpected failures. Handle CORS preflight for local and deployed frontend origins. CORS is not an authorization check.

## Development phases

1. **Scaffold and deploy early.** Add Vite starter, plain CSS, `.gitignore`, README and build commands. Connect `main` to Cloudflare Pages and verify the placeholder URL in a fresh browser.
2. **Auth and configuration.** Create Supabase Free project; add client config and auth views. Commit `.env.example` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` placeholders only. Set real public values locally and in Cloudflare build settings. Verify register, login, refresh and logout.
3. **First vertical slice — complete and deployed.** The tasks table, owner-only read policy and `create` Edge Function are live. The app shows saved tasks and direct authenticated browser writes are denied.
4. **Complete task actions and live updates — applied; isolation checks pending.** The private Realtime migration is applied and the updated `tasks` Edge Function is deployed. Toggle and delete work in the app. Still to verify: two-tab live sync, and the two-account isolation checks below.
5. **Verify and submit — in progress.** UI polish (stat cards, responsive layout) is committed. Run build/lint, complete the checklist below, and record the working HTTPS URL, repo and any required demo or screenshots. Document schema/function deployment and auth settings in README. Confirm the free Supabase project has not paused before grading.

## Signup decision for the class demo

Supabase's default SMTP sends only to project team addresses. If the assignment accepts registration without email verification, use a class-demo project with Confirm email disabled, document that emails are not verified, and test fresh signup in the deployed app. If verified public registration is required, review a no-card custom SMTP option before finalizing auth. A pre-created demo account can make grading easier but does not replace registration if registration is required. Share demo credentials privately, never in the repo.

## Final acceptance checklist

- [ ] `npm ci`, `npm run lint` and `npm run build` succeed once scripts and lockfile exist.
- [ ] Public HTTPS URL supports fresh signup/login/logout and session restore.
- [ ] Create, toggle and delete persist after reload; same-account second tab updates without refresh.
- [ ] Anonymous task reads and function calls are denied; direct browser writes are denied.
- [ ] Test accounts A and B cannot see each other's list or receive each other's private events; cross-owner toggle/delete fail without changing data.
- [ ] Empty, whitespace-only and over-100-character titles are rejected server-side.
- [ ] No server secrets, passwords or session tokens in Git, frontend bundle or logs.
- [x] Poster requirements and submission artifacts checked against the brief (text conversion). Deadline and submission method are not in the brief; confirm them with the lecturer.
- [ ] Lecturer approval of the free replacement stack recorded and mentioned in the README.
- [ ] Two-account demo rehearsed, with a short explanation of how auth, the database and the function work together.
