-- Un compte = un menu, même avec un autre Gmail : email canonique + téléphone + nom de menu uniques, et journal de traçabilité.

-- 1. Email canonique : j.o.h.n+x@gmail.com = john@gmail.com
create function public.canon_email(e text) returns text language sql immutable as $$
  select case when l.d in ('gmail.com', 'googlemail.com')
         then replace(split_part(l.u, '+', 1), '.', '') || '@gmail.com'
         else split_part(l.u, '+', 1) || '@' || l.d end
  from (select lower(split_part(coalesce(e, ''), '@', 1)) u, lower(split_part(coalesce(e, ''), '@', 2)) d) l $$;

alter table public.subscriptions add column email_key text unique;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare p text := public.norm_phone(new.raw_user_meta_data->>'phone'); ek text := public.canon_email(new.email);
begin
  -- libère le numéro ou l'email d'une inscription jamais confirmée (plus d'une heure)
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '1 hour'
    and id in (select user_id from public.subscriptions where phone = p or email_key = ek);
  insert into public.subscriptions(user_id, phone, email_key) values (new.id, p, ek);
  return new;
end $$;

-- 2. Nom de menu unique (casse, accents, espaces et ponctuation ignorés)
create function public.canon_name(n text) returns text language sql immutable as $$
  select regexp_replace(translate(lower(coalesce(n, '')), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ', 'aaaaaaceeeeiiiinooooouuuuyyoa'), '[\s[:punct:]]', '', 'g') $$;

alter table public.restaurants add column name_key text unique;

create function public.check_menu_name() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.name_key := public.canon_name(new.name);
  if new.name_key = '' then raise exception 'NAME_INVALID'; end if;
  if exists (select 1 from public.restaurants where name_key = new.name_key and id <> new.id) then
    raise exception 'NAME_TAKEN';
  end if;
  return new;
end $$;
create trigger restaurants_name before insert or update of name on public.restaurants
  for each row execute function public.check_menu_name();

-- 3. Traçabilité : qui a fait quoi, quand (non modifiable par les utilisateurs)
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid, restaurant_id uuid, action text not null, detail jsonb);
create index on public.audit_log(restaurant_id, at desc);
alter table public.audit_log enable row level security;
create policy "owner reads audit" on public.audit_log for select to authenticated
  using (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()));
revoke insert, update, delete on public.audit_log from anon, authenticated;

create function public.audit() returns trigger language plpgsql security definer set search_path = public as $$
declare rid uuid; r jsonb := to_jsonb(coalesce(new, old)); diff jsonb;
begin
  rid := case tg_table_name when 'restaurants' then (r->>'id')::uuid else (r->>'restaurant_id')::uuid end;
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('old', o.value, 'new', n.value)) into diff
    from jsonb_each(to_jsonb(new)) n join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value and n.key <> 'name_key';
    if diff is null then return new; end if;
  else diff := jsonb_build_object('name', r->>'name'); end if;
  insert into public.audit_log(actor, restaurant_id, action, detail)
    values (auth.uid(), rid, tg_table_name || '.' || lower(tg_op), diff);
  return coalesce(new, old);
end $$;
create trigger audit_restaurants after insert or update or delete on public.restaurants for each row execute function public.audit();
create trigger audit_items after update or delete on public.items for each row execute function public.audit();
create trigger audit_promotions after insert or update or delete on public.promotions for each row execute function public.audit();
