alter table public.restaurants add column if not exists theme jsonb not null default '{}'::jsonb;
grant select (theme) on public.restaurants to anon, authenticated;
grant update (theme) on public.restaurants to authenticated;
