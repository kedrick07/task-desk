<div align="center">

<img src="public/logo.png" alt="TaskDesk logo" width="120" />

# TaskDesk

**A secure, real-time student task manager built with React, Supabase and Cloudflare.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-task--desk.s--kedrick07.workers.dev-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://task-desk.s-kedrick07.workers.dev)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20Postgres%20%7C%20Realtime-3ECF8E?logo=supabase&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-checked-4B32C3?logo=eslint&logoColor=white)

[Live Demo](https://task-desk.s-kedrick07.workers.dev) · [Screenshots](#-screenshots) · [Features](#-features) · [Getting Started](#-getting-started) · [Architecture](#-architecture)

</div>

---

## 📖 About

TaskDesk gives students a simple, private place to organise their work. Sign in, add tasks, tick them off and delete them, while a personal dashboard shows your total, completed and pending tasks.

The project demonstrates a complete client-to-database workflow: authentication, owner-scoped data access, server-side mutations, private real-time updates and deployment of a responsive frontend. It was built for the SSE3308 student task manager assignment, using a lecturer-approved free replacement for Firebase.

## 📸 Screenshots

<table>
  <tr>
    <td align="center"><b>Login / Register</b></td>
    <td align="center"><b>Dashboard</b></td>
  </tr>
  <tr>
    <td><img src="public/login.png" alt="TaskDesk login page" /></td>
    <td><img src="public/dashboard.png" alt="TaskDesk dashboard with tasks" /></td>
  </tr>
</table>

## ✨ Features

| | Feature | Details |
|---|---|---|
| 🔐 | **Accounts** | Email/password registration, sign-in, session restore and logout via Supabase Auth. |
| ✅ | **Task management** | Create, toggle complete/pending, and delete (with confirmation). Titles are trimmed and limited to 100 characters. |
| 📊 | **Dashboard** | Personal greeting, task counts, add-task form, and a list of pending and completed tasks. |
| 🛡️ | **Privacy** | Reads are protected by PostgreSQL row-level security (RLS); writes go through an authenticated Edge Function. |
| ⚡ | **Real-time sync** | Private per-user change signals make other open tabs refetch automatically. |
| ♿ | **Usability** | Responsive layout, labelled inputs, visible focus indicators, loading/error states, offline notice and reduced-motion support. |

> Title editing, descriptions, due dates and priorities are intentionally out of scope.

## 🧰 Tech Stack

| Technology | Role |
|---|---|
| **React + JavaScript** | Login screen, dashboard, forms and interactive task list. |
| **Vite** | Dev server and production build into `dist/`. |
| **Plain CSS** | Responsive styling with no UI library. |
| **Supabase Auth** | Email/password accounts and sessions. |
| **PostgreSQL + RLS** | Task storage with owner-only reads; no direct browser write grants. |
| **Supabase Edge Functions** | The `tasks` function creates, toggles and deletes tasks after verifying the user's token. |
| **Supabase Realtime** | Private change signals so tabs refetch authorised data. |
| **Cloudflare Workers (static assets)** | Hosts the Vite build, with SPA fallback via `wrangler.jsonc`. |
| **ESLint** | Linting for JavaScript and React. |

No separate application server is needed.

## 🏗️ Architecture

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

1. **Authenticate:** Supabase Auth issues a session; the app restores it on reload.
2. **Read:** the browser queries `public.tasks` with its session. RLS returns only rows where `user_id` matches the signed-in user.
3. **Write:** the browser calls the `tasks` Edge Function, which verifies the token, takes the owner from the verified user (never from the request), validates input and mutates the row. Toggle and delete are scoped by task ID **and** owner.
4. **Sync:** a database trigger sends an empty signal to a private per-user Realtime topic; listening tabs refetch through the RLS-protected path. Task contents are never broadcast.

## 🔒 Security

- **Owner-only reads** through RLS; no anonymous reads or direct browser writes.
- **Verified writes:** ownership comes from the access token. Missing and not-owned task IDs both return the same `404`.
- **Private updates:** Realtime topics are authorised per user and carry no task data.
- **Server-only secrets:** the service-role key lives only in the function environment, never in `VITE_*` variables, code, logs or screenshots.
- **CORS allowlist** of exact local and production origins (CORS is not authorisation).

## 🚀 Getting Started

### Prerequisites

- Node.js LTS and npm
- A Supabase project with Email auth enabled
- Supabase CLI (to deploy the function)
- A Cloudflare account (only to deploy your own frontend)

### 1. Install

```sh
git clone https://github.com/kedrick07/task-desk.git
cd task-desk
npm ci
```

### 2. Configure environment

Copy `.env.example` to `.env.local` and fill in your public project values:

```dotenv
VITE_SUPABASE_URL=<your-supabase-project-url>
VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
```

> ⚠️ These values end up in the browser bundle. Never put a secret or service-role key in a `VITE_` variable, and keep `.env.local` out of Git.

### 3. Set up Supabase

1. Enable the Email Auth provider.
2. Apply the SQL files in `supabase/migrations/` in filename order (e.g. via the SQL Editor). They create the tasks table, permissions, owner-only read policy, private Realtime policy and change trigger.
3. Link the project and deploy the function:

   ```sh
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase functions deploy tasks
   ```

4. Set the Auth Site URL and redirect allowlist for your deployed HTTPS URL and for local development. The function's CORS allowlist currently permits `http://localhost:5173` and the production hostname; update it (no wildcards) and redeploy if your hostname differs.

### 4. Run

```sh
npm run dev
```

Open `http://localhost:5173`.

### Available scripts

| Command | Purpose |
|---|---|
| `npm ci` | Install dependencies from the lockfile. |
| `npm run dev` | Start the Vite dev server. |
| `npm run lint` | Run ESLint. |
| `npm run build` | Build to `dist/`. |
| `npm run preview` | Preview the production build locally. |

### Signup and email confirmation

For the class demo, **Confirm email** can be disabled in Supabase Auth if unverified demo accounts are allowed. If confirmation is enabled, users must confirm their email first, and Supabase's default SMTP only sends to project team addresses, so arbitrary signups may need a custom email provider.

## ☁️ Deployment (Cloudflare)

1. Connect the repository to Cloudflare Workers static assets and select the `main` branch.
2. Build command `npm run build`, output directory `dist`.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the Cloudflare build environment (public values only).
4. Add the deployed URL to Supabase Auth settings and the Edge Function CORS allowlist.

## 📁 Project Structure

```text
src/
  App.jsx                    Session, online state, page selection
  App.css, index.css         Application and global styles
  pages/Login.jsx            Sign-in and registration
  pages/Dashboard.jsx        Dashboard and task interaction
  lib/supabase.js            Supabase client configuration
  lib/tasks.js               Task reads and Edge Function calls
public/                      Logo, screenshots and background video
supabase/migrations/         Database, RLS and Realtime SQL
supabase/functions/tasks/    Authenticated task mutation function
scripts/                     Deployed function and direct-access checks
wrangler.jsonc               Cloudflare static-assets configuration
PROJECT_PLAN.md              Scope, milestones and acceptance checklist
```

## ✅ Project Status

The app implements create, toggle, delete and the responsive dashboard, with the migrations and Edge Function applied per the project plan. The project is in its verification and submission phase; the remaining manual checks are tracked in [`PROJECT_PLAN.md`](PROJECT_PLAN.md):

- [ ] Fresh-browser registration, login, logout and session restore on the public URL
- [ ] Task persistence and two-tab live updates for create, toggle and delete
- [ ] Anonymous and direct-write denial, plus two-account isolation
- [ ] Server-side title validation and a demo rehearsal

Run `npm run lint` and `npm run build` after changes. A passing local build does not prove the hosted app, auth, Realtime or security checks work.

<details>
<summary><b>Optional: deployed security check scripts</b></summary>

<br />

- `scripts/check-deployed-tasks.mjs` checks function validation, ownership and cross-owner mutations.
- `scripts/check-direct-access.mjs` checks anonymous and cross-user reads and attempts direct writes.

Both send real requests and create disposable tasks, so use two **test accounts** only, never real data, and check for leftovers afterwards. Never use a service-role key. In a private Bash session:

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

</details>

<details>
<summary><b>Suggested demo walkthrough</b></summary>

<br />

1. Register and sign in as test account A; create tasks and show the dashboard counts.
2. Open a second tab as A; create, complete and delete a task and watch the other tab update.
3. Sign in as test account B in a separate browser profile and confirm A's tasks are not visible.
4. As B, try to toggle or delete one of A's tasks by UUID and expect a generic `404`.
5. Explain how Auth identifies the user, RLS protects reads, the Edge Function handles writes and Realtime triggers an authorised refetch.

</details>

## 🎓 Assignment Terminology

| Brief terminology | TaskDesk equivalent |
|---|---|
| Firebase Authentication | Supabase Auth |
| Firestore with real-time display | PostgreSQL and private Supabase Realtime Broadcast |
| Callable Cloud Functions | The `tasks` Supabase Edge Function |
| Firestore Security Rules | PostgreSQL RLS and Edge Function ownership checks |

---

<div align="center">

Built by [Kedrick Selvanesan](https://github.com/kedrick07) for SSE3308 · Universiti Putra Malaysia

</div>
