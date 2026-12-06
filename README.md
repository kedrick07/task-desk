# Student Task Manager

A React and Vite Student Task Manager with Supabase email/password
authentication. Task management will be added in a later phase.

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
