create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  constraint tasks_title_length check (char_length(btrim(title)) between 1 and 100)
);

create index tasks_user_created_at_idx
  on public.tasks (user_id, created_at desc);

alter table public.tasks enable row level security;

create policy "Users can read their own tasks"
  on public.tasks
  for select
  to authenticated
  using (auth.uid() = user_id);

revoke all on table public.tasks from public, anon, authenticated;
grant select on table public.tasks to authenticated;
grant all on table public.tasks to service_role;
