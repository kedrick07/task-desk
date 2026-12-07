# Student Task Manager

A responsive task manager for students. Register or sign in with email and
password, create tasks, mark them complete, and delete them. The task list is
private to the signed-in user and updates in real time across that user's tabs.
Task titles are limited to 100 characters; title editing is not part of this
project.

The assignment brief names Firebase. This project uses the lecturer-approved
free replacement stack; keep the approval record outside this repository.

## Brief terminology

| Firebase term in the brief | This project's equivalent |
|---|---|
| Firebase Authentication | Supabase Auth (email and password) |
| Firestore with real-time display | PostgreSQL with private Supabase Realtime Broadcast |
| Callable Cloud Functions | The `tasks` Supabase Edge Function (`create`, `toggle`, `delete`) |
| Firestore Security Rules | PostgreSQL row-level security (RLS) and ownership checks in the Edge Function |

## How it works

Supabase Auth issues the signed-in user's session. The browser uses that
session with the Supabase publishable key to read `public.tasks`; PostgreSQL
RLS restricts reads to rows whose `user_id` matches `auth.uid()`, and database
grants deny browser writes. The browser sends create, toggle, and delete
requests to the `tasks` Edge Function. The function verifies the access token
with Supabase Auth, derives the owner from the verified user, and uses its
server-only service-role key for mutations scoped to both task ID and owner.
For live updates, a database trigger broadcasts an empty change signal on a
private per-user topic; each open tab then refetches its tasks through the
RLS-protected read path rather than receiving task contents over Realtime.

## Requirements

- Node.js LTS and npm
- A Supabase project
- A Cloudflare account for deployment

## Local setup

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Copy `.env.example` to `.env.local`.
3. Set the two frontend variables in `.env.local`:

   | Variable | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | Your Supabase project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Your Supabase publishable key |

   These are public client configuration values and are included in the
   browser build. Never put a secret or service-role key in a `VITE_` variable.

4. In Supabase Auth settings, enable the Email provider and configure the Site
   URL and redirect URLs as described under [Signup and email confirmation](#signup-and-email-confirmation).
5. Apply the database migrations and deploy the Edge Function as described
   under [Supabase deployment](#supabase-deployment).
6. Start the development server:

   ```sh
   npm run dev
   ```

   Vite uses `http://localhost:5173` by default.

Useful local checks:

```sh
npm run lint
npm run build
npm run preview
```

## Signup and email confirmation

For the class demo, the documented signup policy is to disable **Confirm
email** in Supabase Auth if the assignment permits unverified demo accounts.
With confirmation disabled, students can enter the app immediately, but their
email addresses are not verified.

If confirmation is enabled, new users must confirm their email before they can
sign in. Supabase's default SMTP is restricted to project team addresses, so
public registration may not work for arbitrary class accounts without a
separately configured email provider. Confirm the required policy with the
lecturer; do not treat a pre-created demo account as a substitute for
registration if registration is required.

Set Supabase's Site URL to the deployed HTTPS URL and allow the local URL
`http://localhost:5173` for development. Add the deployed URL to the redirect
allowlist as well.

## Supabase deployment

1. Create or select the Supabase project and enable the Email Auth provider.
2. Apply the SQL files in `supabase/migrations/` in filename order. They create
   the tasks table, owner-only read policy and grants, plus private per-user
   Realtime authorization and the task-change trigger. You can apply the SQL
   through the Supabase SQL Editor.
3. Install and authenticate the Supabase CLI, then link the local project:

   ```sh
   supabase login
   supabase link --project-ref <PROJECT_REF>
   ```

4. Deploy the function:

   ```sh
   supabase functions deploy tasks
   ```

   The function reads `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
   `SUPABASE_SERVICE_ROLE_KEY` from its server environment. Supabase provides
   project API values to Edge Functions. Keep the service-role key server-side;
   never add it to `.env.local`, Cloudflare frontend variables, source code, or
   this README.
5. In Supabase Auth settings, set the Site URL and redirect URLs. The Edge
   Function's current CORS allowlist permits `http://localhost:5173` and the
   production hostname below. CORS is not an authorization control; the
   function still verifies every user's token.

## Cloudflare deployment

The current deployment is a Cloudflare Workers static-assets project at
[task-desk.s-kedrick07.workers.dev](https://task-desk.s-kedrick07.workers.dev).
The repository includes `wrangler.jsonc` with `dist` as the static asset
directory and SPA fallback handling.

1. Connect the repository to the Cloudflare Workers static-assets deployment
   flow and select the `main` branch.
2. Set the build command to `npm run build` and the output directory to `dist`.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the
   Cloudflare build environment, then deploy. These values are public and will
   be present in the frontend bundle; do not add server secrets there.
4. Set the Supabase Auth Site URL and redirect allowlist to the deployed HTTPS
   URL. The deployed hostname must also match the Edge Function's exact CORS
   allowlist. If the hostname changes, update that allowlist and redeploy the
   function; do not replace it with a wildcard.

Cloudflare builds the static app from `main` on push. Deployment and hosted
settings are managed in Cloudflare and Supabase; they are not changed by local
builds.

## Security summary

- **Reads:** RLS permits authenticated users to select only their own rows.
  Anonymous access is denied. Authenticated browser roles have no task write
  grants.
- **Writes:** all task mutations go through the Edge Function. It verifies the
  bearer token, ignores any client-supplied owner ID, and filters toggle/delete
  by both task ID and verified owner. Missing and not-owned task IDs return the
  same 404 response.
- **Realtime:** topics are private and keyed by user ID. RLS authorizes
  subscribers only to their own topic, and broadcast payloads contain no task
  data; clients refetch through RLS.
- **Secrets:** the frontend uses only the Supabase URL and publishable key.
  The service-role key must remain in the Edge Function's server environment.
  Never commit real keys, passwords, access tokens, or `.env.local`.
- **CORS:** the function accepts only the configured local and production
  origins. CORS limits browser origins but does not replace token verification
  or ownership checks.

## Deployed function security checks

Use two distinct test accounts in the same Supabase project. The following
script sends real requests to the deployed function. It creates a disposable
task with account A, tries to assign it to B, attempts cross-owner mutations as
B, checks the results with RLS-protected reads, and attempts to delete the test
task. A broken deployment may allow those attempted mutations. Do not use
production accounts or real tasks. Broken title validation may also create
invalid-title tasks; if cleanup fails, check account A and remove any test
tasks manually.

In a private Bash session, supply the function URL, the project's public
publishable (or anon) key, and each account's current **access token**. Do not
use a service-role key. Read tokens without echoing or placing them in shell
history, and never store them in files or `VITE_` variables:

```sh
export TASKS_FUNCTION_URL="https://<project-ref>.supabase.co/functions/v1/tasks"
export SUPABASE_PUBLISHABLE_KEY="<public-publishable-or-anon-key>"
read -r -s -p "Account A access token: " TEST_TOKEN_A; echo
read -r -s -p "Account B access token: " TEST_TOKEN_B; echo
export TEST_TOKEN_A TEST_TOKEN_B
node scripts/check-deployed-tasks.mjs
unset TEST_TOKEN_A TEST_TOKEN_B
```

Each result shows the actual and expected HTTP status. The spoof and
cross-owner checks also fail if the expected ownership or unchanged task state
cannot be verified. The script exits nonzero on a failure; refresh expired
tokens and rerun as needed. It does not replace the two-account Realtime,
anonymous read, direct write, or browser CORS checks.

## Demo script

Use test accounts and separate browser profiles for A and B. Do not put
passwords, access tokens, or real keys in this repository or in screenshots.

1. Register accounts A and B. If email confirmation is enabled, complete
   confirmation for both accounts before signing in.
2. Sign in as A and create two tasks with recognizable names, such as
   `A-private-task-1` and `A-private-task-2`.
3. Sign in as B in a separate profile. Show that neither of A's tasks appears
   in B's list.
4. For a cross-owner mutation check, obtain one of A's task UUIDs from the
   Supabase table viewer. Using a test client authenticated as B, invoke the
   `tasks` function with a `toggle` action for that UUID:

   ```json
   {
     "action": "toggle",
     "taskId": "<ACCOUNT_A_TASK_UUID>",
     "completed": true
   }
   ```

   Expect HTTP `404` with the generic `Task not found.` response. Refresh A's
   list and confirm the task is unchanged. A cross-owner `delete` request may
   be demonstrated instead; it should also return `404` and leave A's task
   untouched. Keep any temporary test access token private and out of logs.
5. Open two tabs signed in as A. Create, complete, and delete a task in the
   first tab. Show that the second tab updates without a manual reload.
6. Explain that the function authenticates the user, the database enforces
   read isolation with RLS, and Realtime sends only a signal that triggers an
   authorized refetch.
