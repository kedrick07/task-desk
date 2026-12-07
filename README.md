# TaskDesk

**A full-stack student task manager built with React, Supabase, and Cloudflare.**

TaskDesk gives students a simple place to organise their work. Users can
register or sign in, create tasks, mark them complete, and delete them. A
personal dashboard shows total, completed, and pending tasks; changes are
designed to appear across the same user's open tabs without a manual refresh.

The project demonstrates a complete client-to-database workflow: authentication,
owner-scoped data access, server-side mutations, private real-time updates, and
deployment of a responsive frontend. It was built for the SSE3308 student task
manager assignment using a lecturer-approved free replacement for Firebase.
The approval record should be kept outside this repository.

- **App:** [task-desk.s-kedrick07.workers.dev](https://task-desk.s-kedrick07.workers.dev)
- **Repository:** [github.com/kedrick07/task-desk](https://github.com/kedrick07/task-desk)

## At a glance

- **Accounts:** email/password registration, sign-in, session restoration, and
  logout through Supabase Auth.
- **Task management:** create a task, toggle its completion status, or delete it
  after confirmation. Task titles are trimmed and limited to 100 characters.
- **Dashboard:** a personalised greeting, task counts, an add-task form, and a
  list of pending and completed tasks.
- **Privacy:** task reads are restricted by database row-level security (RLS);
  mutations go through an authenticated Edge Function.
- **Real-time design:** private per-user change notifications prompt each open
  tab to reload its authorised task list.
- **Usability:** responsive layout, labelled inputs, keyboard focus indicators,
  loading and error messages, an offline notice, and reduced-motion support.

Title editing, task descriptions, due dates, and priorities are not part of
the current scope.

## Screenshots

Screenshots are to be added manually. Use a test account and example tasks;
do not include real email addresses, passwords, access tokens, or other
private data.

### Dashboard

*Placeholder: add a screenshot of the dashboard with example tasks and task
summary cards.*

<!-- Replace this comment with: ![TaskDesk dashboard with example tasks](docs/screenshots/dashboard.png) -->

### Sign-in and registration

*Placeholder: add a screenshot of the sign-in and registration screen.*

<!-- Replace this comment with: ![TaskDesk sign-in and registration screen](docs/screenshots/sign-in.png) -->

## Technology stack

| Technology | Role in TaskDesk |
|---|---|
| **React and JavaScript** | Build the login screen, dashboard, forms, and interactive task list. React state reflects loading, errors, task actions, and the active session. |
| **Vite** | Runs the local development server and builds the frontend into static assets in `dist/`. |
| **Plain CSS** | Provides the responsive layout, visual styling, focus indicators, and reduced-motion styles without a UI component library. |
| **Supabase Auth** | Manages email/password accounts and the signed-in session. The session identifies the user for data access. |
| **PostgreSQL and RLS** | Store tasks and enforce owner-only reads at the database level. Browser roles do not receive direct task write grants. |
| **Supabase Edge Functions** | Run the `tasks` server-side function for creating, toggling, and deleting tasks after verifying the user's token. |
| **Supabase Realtime** | Delivers private change signals for a user's tasks so open tabs can refetch the latest authorised data. |
| **Cloudflare Workers static assets** | Hosts the Vite build. The repository's `wrangler.jsonc` points to `dist/` and configures single-page application fallback. |
| **ESLint** | Checks the JavaScript and React code for lint issues. |

No separate application server is required: the React frontend communicates
with Supabase for authentication, data, real-time notifications, and task
mutations.

### Assignment terminology

The assignment brief names Firebase. The lecturer-approved replacement stack
implements the same core responsibilities as follows:

| Brief terminology | TaskDesk equivalent |
|---|---|
| Firebase Authentication | Supabase Auth |
| Firestore with real-time display | PostgreSQL and private Supabase Realtime Broadcast |
| Callable Cloud Functions | The `tasks` Supabase Edge Function |
| Firestore Security Rules | PostgreSQL RLS and Edge Function ownership checks |

## How the application works

```text
Browser: React + Vite
  |-- Sign in / restore session ----------> Supabase Auth
  |-- Read own tasks ---------------------> PostgreSQL + RLS
  |-- Create / toggle / delete ----------> tasks Edge Function
  |                                           |-- Verify user with Auth
  |                                           `-- Write owned task to PostgreSQL
  `-- Receive private change signal <----- Supabase Realtime <----- Database trigger
       `-- Refetch tasks through RLS
```

1. **Authentication:** Supabase Auth issues a session after sign-in. The app
   restores the session on reload and shows the dashboard when a user is
   signed in.
2. **Reading tasks:** the browser uses the session and the project's public
   publishable key to query `public.tasks`. PostgreSQL RLS allows authenticated
   users to read only rows whose `user_id` matches their user ID.
3. **Changing tasks:** the browser calls the `tasks` Edge Function rather than
   writing to the table directly. The function verifies the access token,
   derives the owner from the verified user, validates the request, and
   performs the mutation. Toggle and delete are scoped by both task ID and
   owner.
4. **Refreshing other tabs:** a database trigger sends an empty change signal
   to a private per-user Realtime topic. Tabs listening to that topic refetch
   tasks through the same RLS-protected read path; task contents are not
   broadcast in the notification.

### Task data

The `public.tasks` table stores a generated UUID, the owner's user ID, the
title, completion status, and creation time. New tasks default to pending.
An index on owner and creation time supports listing a user's newest tasks
first. Database migrations define the table, constraints, permissions, and
Realtime policies.

## Security design

- **Owner-only reads:** PostgreSQL RLS restricts authenticated users to their
  own tasks; anonymous reads and direct browser task writes are not granted.
- **Authenticated writes:** the Edge Function verifies the bearer token and
  does not take ownership from request data. Missing and not-owned task IDs
  return the same `404` response for toggle and delete.
- **Private updates:** Realtime subscriptions are authorised for the matching
  user's topic. Notifications contain a change signal, not task contents.
- **Server-only credentials:** the function uses a service-role key in its
  server environment. It must never be placed in frontend variables, source
  code, screenshots, logs, or this README.
- **CORS:** the function has an explicit local and production origin
  allowlist. CORS is not an authorisation mechanism and does not replace token
  verification or ownership checks.

These are implemented safeguards, not a claim that every security and
real-time scenario has been independently verified. See
[Project status and verification](#project-status-and-verification).

## Repository structure

```text
src/
  App.jsx                    Session, online state, and page selection
  App.css, index.css         Application and global styles
  pages/Login.jsx            Sign-in and registration screen
  pages/Dashboard.jsx        Dashboard and task interaction
  lib/supabase.js            Supabase client configuration
  lib/tasks.js               Task reads and Edge Function calls
public/                      Logo and background video
supabase/migrations/         Database, RLS, and Realtime SQL migrations
supabase/functions/tasks/    Authenticated task mutation function
scripts/                     Deployed function and direct-access checks
wrangler.jsonc               Cloudflare static-assets configuration
PROJECT_PLAN.md              Scope, milestones, and acceptance checklist
```

## Run locally

### Prerequisites

- Node.js LTS and npm
- A Supabase project with email authentication enabled
- The Supabase CLI if deploying the function
- A Cloudflare account only if deploying your own frontend

1. Install the locked dependencies from the repository root:

   ```sh
   npm ci
   ```

2. Copy `.env.example` to `.env.local` and fill in:

   ```dotenv
   VITE_SUPABASE_URL=<your-supabase-project-url>
   VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
   ```

   These are public client configuration values and are included in the
   browser build. Never use a secret or service-role key in a `VITE_`
   variable. Keep `.env.local` out of Git.

3. Configure Supabase Auth, apply the migrations, and deploy the task function
   as described below.
4. Start the frontend:

   ```sh
   npm run dev
   ```

   Open the URL printed by Vite, normally `http://localhost:5173`. The
   function's local CORS allowlist currently expects that exact origin.

### Available commands

| Command | Purpose |
|---|---|
| `npm ci` | Install dependencies from the lockfile. |
| `npm run dev` | Start the Vite development server. |
| `npm run lint` | Run ESLint. |
| `npm run build` | Create the production build in `dist/`. |
| `npm run preview` | Serve the built frontend locally for preview. |

## Supabase setup and deployment

1. Create or select a Supabase project and enable the Email Auth provider.
2. Apply the SQL files in `supabase/migrations/` in filename order, for
   example through the Supabase SQL Editor. They create the tasks table,
   permissions, owner-only read policy, private Realtime policy, and
   task-change trigger.
3. Install and authenticate the Supabase CLI, then link the project:

   ```sh
   supabase login
   supabase link --project-ref <PROJECT_REF>
   ```

4. Deploy the Edge Function:

   ```sh
   supabase functions deploy tasks
   ```

   The function reads `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
   `SUPABASE_SERVICE_ROLE_KEY` from its server environment. Supabase provides
   project API values to Edge Functions. Keep the service-role key server-side;
   never add it to `.env.local` or Cloudflare frontend variables.
5. Configure the Auth Site URL and redirect allowlist for the deployed HTTPS
   URL and local development. The function's current CORS allowlist permits
   `http://localhost:5173` and the production hostname linked above. If the
   production hostname changes, update the exact allowlist and redeploy the
   function; do not replace it with a wildcard.

### Signup and email confirmation

For the class demo, the documented option is to disable **Confirm email** in
Supabase Auth if the assignment permits unverified demo accounts. Users can
then enter immediately, but their email addresses are not verified.

If confirmation is enabled, new users must confirm their email before signing
in. Supabase's default SMTP is restricted to project team addresses, so
registration for arbitrary class accounts may require a separately configured
email provider. Confirm the required policy with the lecturer; a pre-created
demo account does not replace registration if registration is required.

## Cloudflare deployment

The project is configured for Cloudflare Workers static assets, with `dist/`
as the asset directory and SPA fallback in `wrangler.jsonc`.

1. Connect the repository to the Cloudflare Workers static-assets deployment
   flow and select the `main` branch.
2. Set the build command to `npm run build` and the output directory to `dist`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the
   Cloudflare build environment. These values are public in the frontend
   bundle; do not add server secrets there.
4. Configure the deployed HTTPS URL in Supabase Auth and ensure it matches the
   Edge Function's CORS allowlist.

Local builds do not change hosted settings or deploy the application.

## Project status and verification

The task table, owner-only read policy, private Realtime migration, and task
Edge Function have been applied or deployed according to the project plan.
The app implements create, toggle, delete, and the responsive dashboard.
The project remains in its verification and submission phase.

The following checks are still recorded as pending in
[`PROJECT_PLAN.md`](PROJECT_PLAN.md):

- Verify registration, login, logout, and session restoration on the public
  HTTPS app with a fresh browser.
- Verify task persistence and same-account, two-tab updates for create, toggle,
  and delete.
- Verify anonymous access and direct browser writes are denied, and rehearse
  two-account isolation for reads, mutations, and private Realtime events.
- Verify server-side title validation, rehearse the demo, and confirm the free
  Supabase project is active before grading.

Run `npm run lint` and `npm run build` after changes. A successful local build
does not establish that the hosted app, authentication, Realtime, or security
checks work.

### Optional deployed security checks

The repository includes two scripts for use against a deployed Supabase
project:

- `scripts/check-deployed-tasks.mjs` checks function validation, ownership,
  and cross-owner mutations.
- `scripts/check-direct-access.mjs` checks anonymous and cross-user reads and
  attempts direct task writes.

Both send real requests and create disposable tasks. A misconfigured
deployment could allow attempted writes; cleanup may also fail. Use two
distinct **test accounts**, never production accounts or real tasks, and check
for leftover test data afterward. These scripts do not replace the manual
two-tab Realtime and browser checks.

In a private Bash session, provide the function URL, the public publishable
or anon key, and each account's current access token. Do not use a service-role
key. Read tokens without echoing or placing them in shell history; never store
them in files or frontend variables.

```sh
export TASKS_FUNCTION_URL="https://<project-ref>.supabase.co/functions/v1/tasks"
export SUPABASE_PUBLISHABLE_KEY="<public-publishable-or-anon-key>"
read -r -s -p "Account A access token: " TEST_TOKEN_A; echo
read -r -s -p "Account B access token: " TEST_TOKEN_B; echo
export TEST_TOKEN_A TEST_TOKEN_B

node scripts/check-deployed-tasks.mjs
node scripts/check-direct-access.mjs

unset TEST_TOKEN_A TEST_TOKEN_B
```

The scripts report results and exit nonzero on failures. Refresh expired tokens
and rerun as needed. If cleanup is not confirmed, remove the indicated
disposable tasks manually.

### Suggested demo

1. Register and sign in as test account A; create example tasks and show the
   dashboard counts.
2. Open a second tab as A. Create, complete, and delete a task in the first
   tab; check that the second tab updates without a manual reload.
3. Sign in as test account B in a separate browser profile and confirm A's
   tasks are not visible.
4. With a test client authenticated as B, attempt to toggle or delete an A
   task by UUID. Expect a generic `404` response and confirm that A's task
   remains unchanged. Keep access tokens private.
5. Explain how Auth identifies the user, RLS protects reads, the Edge Function
   handles writes, and Realtime triggers an authorised refetch.
