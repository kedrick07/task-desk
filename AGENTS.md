# Agent instructions — Student Task Manager

Read `PROJECT_PLAN.md` before changing code. It defines scope, stack, phases and acceptance checks. The lab is verified; the final assignment poster is pending verification. Do not invent poster requirements. Follow the human's latest explicit decisions and flag conflicts before changing architecture or scope.

## Workflow

1. Work on one requested phase or feature at a time. State the intended change and proposed files before a substantial edit.
2. Keep changes small, readable and easy for a student to explain. Preserve existing work and avoid unrelated refactors. Do not add packages or new cloud services without a clear need and human approval.
3. Run relevant checks. Once available, use `npm ci`, `npm run lint`, and `npm run build` from the repo root. Use `npm run dev` for local browser testing. Report exactly what ran, what passed, and what remains manual or blocked.
4. Summarize changed files, behavior and the next verification step. Never claim a deployment or test succeeded unless verified. Do not deploy, modify hosted settings/data, merge PRs or enable billing without explicit approval.

## Implementation boundaries

- React + Vite (JavaScript), plain CSS, Supabase Free (Auth/Postgres/Realtime/Edge Functions), Cloudflare Pages Free. No Firebase, paid services, custom server, unnecessary UI or state libraries, or optional features outside the agreed phase.
- Keep the Vite app at repo root. Prefer `src/pages/` for the auth screen and dashboard, `src/lib/` for Supabase configuration and small data helpers, `supabase/migrations/` for database changes, and `supabase/functions/tasks/` for task mutations. Create directories only when needed.
- Browser reads must be owner-scoped by database RLS; UI filters aren't authorization. No direct browser task writes. Verify user identity in the Edge Function; derive owner from the token's verified user, never from request data. Scope mutations by both ID and owner. Keep public errors generic where needed; avoid leaking internals or tokens.
- Keep Realtime private per user, refetch authorized data on change, and remove listeners on logout/account switch. Never loosen authorization to make realtime, CORS or local testing work.
- Commit `.env.example` with placeholders. Never commit `.env` files with real values or place service-role credentials, SMTP secrets or passwords in `VITE_*` variables, code, tests, logs or docs.
- Favor semantic markup, labeled inputs, keyboard navigation and visible loading/empty/error states. Do not add mock functionality to the deployed app as a substitute for the real backend.

## Review checklist

Check the current milestone against `PROJECT_PLAN.md`; include two-account isolation tests for data access changes. Stop and ask if delivery requires a paid plan, a new credential, unverified poster scope or a destructive migration. For the initial task, scaffold only: a placeholder page, commands in README and a passing build.
