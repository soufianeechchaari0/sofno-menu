create table public.orders (
  id uuid primary key default gen_random_uuid(),
  num bigint generated always as identity,
  token uuid not null unique default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  table_no text, lines jsonb not null, total numeric(10,2) not null,
  status text not null default 'new' check (status in ('new','preparing','ready','paid','refused')),
  rating int check (rating between 1 and 5), comment text,
  created_at timestamptz not null default now());
create index on public.orders(restaurant_id, created_at desc);
create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  status text not null, at timestamptz not null default now());

create function public.log_order() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = old.status then return new; end if;
    if (old.status, new.status) not in (('new','preparing'),('new','refused'),('preparing','ready'),('ready','paid'))
      then raise exception 'BAD_STATUS'; end if;
  end if;
  insert into public.order_events(order_id, status) values (new.id, new.status);
  return new;
end $$;
create trigger orders_log_new after insert on public.orders for each row execute function public.log_order();
create trigger orders_log_upd after update of status on public.orders for each row execute function public.log_order();

alter table public.orders enable row level security;
alter table public.order_events enable row level security;
create policy "owner reads" on public.orders for select to authenticated
  using (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()));
create policy "owner updates" on public.orders for update to authenticated
  using (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()));
revoke insert, update, delete on public.orders from anon, authenticated;
grant update (status) on public.orders to authenticated;
create policy "owner reads events" on public.order_events for select to authenticated
  using (order_id in (select id from public.orders));

-- Le client passe par ces fonctions ; les prix viennent de la base
create function public.place_order(rid uuid, cart jsonb, t text) returns uuid
language plpgsql security definer set search_path = public as $$
declare l jsonb; s numeric; tk uuid;
begin
  if not exists (select 1 from restaurants where id = rid and published and is_open) then raise exception 'CLOSED'; end if;
  if (select count(*) from orders where restaurant_id = rid and status = 'new' and created_at > now() - interval '10 minutes') >= 30
    then raise exception 'BUSY'; end if;
  select jsonb_agg(jsonb_build_object('n', i.name, 'q', c.q, 'p', i.price)), sum(i.price * c.q) into l, s
  from (select key::uuid id, value::int q from jsonb_each_text(cart)) c
  join items i on i.id = c.id and i.restaurant_id = rid and i.available
  where c.q between 1 and 50;
  if l is null then raise exception 'EMPTY'; end if;
  insert into orders(restaurant_id, lines, total, table_no) values (rid, l, s, left(t, 10)) returning token into tk;
  return tk;
end $$;
create function public.track_order(tk uuid) returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('num', num, 'status', status, 'total', total, 'rating', rating) from orders where token = tk $$;
create function public.review_order(tk uuid, stars int, note text) returns void language sql security definer set search_path = public as $$
  update orders set rating = stars, comment = left(note, 200) where token = tk and status = 'paid' and rating is null $$;
