create policy "Users can receive their own task updates"
  on realtime.messages
  for select
  to authenticated
  using (
    realtime.topic() = 'tasks:' || (select auth.uid())::text
  );

create function public.broadcast_task_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  task_owner_id uuid;
begin
  if tg_op = 'DELETE' then
    task_owner_id := old.user_id;
  else
    task_owner_id := new.user_id;
  end if;

  perform realtime.send(
    payload => '{}'::jsonb,
    event => 'task_changed',
    topic => 'tasks:' || task_owner_id::text,
    private => true
  );

  return null;
end;
$$;

revoke all on function public.broadcast_task_change() from public, anon, authenticated;

create trigger tasks_broadcast_changes
  after insert or update or delete on public.tasks
  for each row
  execute function public.broadcast_task_change();
