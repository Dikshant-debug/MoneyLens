-- Run once in your Supabase project: SQL Editor -> New query -> paste -> Run.
create table if not exists public.moneylens_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.moneylens_state enable row level security;

-- Each signed-in user can only see and change their own row.
create policy "own row: select" on public.moneylens_state for select using (auth.uid() = user_id);
create policy "own row: insert" on public.moneylens_state for insert with check (auth.uid() = user_id);
create policy "own row: update" on public.moneylens_state for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row: delete" on public.moneylens_state for delete using (auth.uid() = user_id);

-- Live sync: lets the phone and the website update each other within a second or two.
-- (Without this they still sync every 15 seconds and whenever you switch back to the app.)
do $$
begin
  alter publication supabase_realtime add table public.moneylens_state;
exception when duplicate_object then null;
end $$;
