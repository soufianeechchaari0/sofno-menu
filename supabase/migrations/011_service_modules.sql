-- Additif : à exécuter après 010. orders existe déjà (007), on l'étend seulement.
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  label text not null check (char_length(label) between 1 and 10),
  capacity int not null default 4 check (capacity between 1 and 50),
  status text not null default 'free' check (status in ('free','occupied','reserved')),
  unique (restaurant_id, label), unique (id, restaurant_id));
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  guest_name text not null, phone text, party_size int not null check (party_size between 1 and 100),
  starts_at timestamptz not null, table_id uuid,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  created_at timestamptz not null default now(),
  foreign key (table_id, restaurant_id) references public.restaurant_tables (id, restaurant_id));
create table if not exists public.staff_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  name text not null, role text not null check (role in ('admin','server','kitchen','driver')),
  pin_hash text, created_at timestamptz not null default now());
create unique index if not exists orders_id_rest on public.orders (id, restaurant_id);
create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  order_id uuid not null, address text not null, phone text,
  status text not null default 'to_pickup' check (status in ('to_pickup','en_route','delivered','collected','settled')),
  created_at timestamptz not null default now(),
  foreign key (order_id, restaurant_id) references public.orders (id, restaurant_id) on delete cascade);

do $$ declare t text; begin
  foreach t in array array['restaurant_tables','reservations','staff_members','deliveries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner all" on public.%I', t);
    execute format('create policy "owner all" on public.%I for all to authenticated
      using (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()))
      with check (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
  foreach t in array array['orders','reservations','restaurant_tables','deliveries'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t)
    then execute format('alter publication supabase_realtime add table public.%I', t); end if;
  end loop;
end $$;

grant select, insert, update, delete on public.restaurant_tables, public.reservations, public.deliveries to authenticated;

-- Commandes manuelles par le propriétaire
drop policy if exists "owner inserts" on public.orders;
create policy "owner inserts" on public.orders for insert to authenticated
  with check (status = 'new' and restaurant_id in (select id from public.restaurants where owner_id = auth.uid()));
grant insert (restaurant_id, table_no, lines, total) on public.orders to authenticated;

-- Le PIN est haché et jamais relisible
revoke all on public.staff_members from authenticated;
grant select (id, restaurant_id, name, role, created_at), delete on public.staff_members to authenticated;
create or replace function public.add_staff(rid uuid, nm text, rl text, pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from restaurants where id = rid and owner_id = auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if coalesce(pin, '') <> '' and pin !~ '^[0-9]{4,6}$' then raise exception 'BAD_PIN'; end if;
  insert into staff_members(restaurant_id, name, role, pin_hash)
  values (rid, nm, rl, case when coalesce(pin, '') <> '' then crypt(pin, gen_salt('bf')) end);
end $$;
revoke all on function public.add_staff(uuid, text, text, text) from public, anon;
grant execute on function public.add_staff(uuid, text, text, text) to authenticated;
