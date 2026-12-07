# Student Task Manager

A React and Vite Student Task Manager with Supabase email/password
authentication, an owner-scoped task list, and task creation.

## Requirements

- Node.js LTS
- npm

## Local development

Install dependencies:

```sh
npm install
```

## Auth setup

1. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` with your Supabase project URL and
   publishable key.
2. In Supabase Auth settings, enable the Email provider. For the class demo,
   turn Confirm email off; registered email addresses are **not verified**.
   If it is on, registration may require email confirmation.
3. Set the Supabase Site URL to the deployed app URL, and add
   `http://localhost:5173` to the redirect URLs for local development. If Vite
   uses a different port, add that URL too.
4. Set the same two variables in Cloudflare Pages build settings (or the
   equivalent Workers static-assets settings used by this project), then
   redeploy so they are included in the build.

Never put a Supabase secret or `service_role` key in any `VITE_` variable.

## Tasks setup

1. Apply the migrations in `supabase/migrations/` to the Supabase project in
   filename order, for example by running their SQL in the Supabase SQL Editor.
   The Phase 4 migration configures private per-user task change broadcasts.
2. Deploy the `tasks` Edge Function using the Supabase CLI. The function uses
   the project's `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
   `SUPABASE_SERVICE_ROLE_KEY` server environment variables. Never expose the
   service-role key to the browser or commit it to the repository.
3. Sign in and create, toggle, or delete a task. The app reads tasks through
   the authenticated Supabase client; all task mutations go through the Edge
   Function.

### Phase 3 security checks

- Sign in as account A, create a task, reload, and confirm it persists.
- Sign in as account B and confirm A's task is not returned.
- From an authenticated browser client, try direct task insert, update, and
  delete operations; they must be denied.
- Try an anonymous task read and a function request without a valid user token;
  neither may access or create task data.
- Invoke create as A with a forged `user_id` for B; the saved task must belong
  to A. Whitespace-only and over-100-character titles must be rejected.

### Phase 4 verification

- Sign in to the same account in two tabs. Create, toggle, and delete in one tab
  and confirm the other tab updates without reloading.
- Sign in as A and B in separate sessions. Confirm B cannot receive A's task
  updates, and cross-owner toggle and delete requests return the same generic
  404 as missing tasks without changing A's data.

## Running locally

Start the development server:

```sh
npm run dev
```

Create a production build:

```sh
npm run build
```

Preview the production build locally:

```sh
npm run preview
```

## Deployment

The app is deployed as a Cloudflare Workers static-assets project at
[task-desk.s-kedrick07.workers.dev](https://task-desk.s-kedrick07.workers.dev).
It deploys from the `main` branch on every push.

Cloudflare build settings:

- Build command: `npm run build`
- Output directory: `dist`

`PROJECT_PLAN.md` describes Cloudflare Pages, but Cloudflare's setup flow
created a Workers static-assets project instead. It provides the same free
static hosting.
