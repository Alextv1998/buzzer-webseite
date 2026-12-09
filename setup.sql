create table if not exists public.showlex_state (id text primary key, data jsonb not null);
alter table public.showlex_state enable row level security;
revoke all on public.showlex_state from anon, authenticated;
insert into public.showlex_state values ('main','{"active":"musiklex","profiles":[{"id":"musiklex","name":"#Musiklex","color":"#f97316","layout":null,"settings":{}}]}') on conflict do nothing;
