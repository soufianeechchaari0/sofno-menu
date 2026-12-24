alter table public.restaurants drop constraint if exists restaurants_template_id_check;
alter table public.restaurants add constraint restaurants_template_id_check
  check (template_id ~ '^t([1-9]|[1-4][0-9]|5[0-4])$');

-- Un numéro = un compte
alter table public.subscriptions add column phone text unique;

create function public.norm_phone(p text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p,''), '[^0-9]', '', 'g');
begin
  if d = '' then return null; end if;
  if d like '00%' then d := substr(d,3); elsif d like '0%' then d := '212' || substr(d,2); end if;
  if length(d) not between 10 and 15 then raise exception 'PHONE_INVALID'; end if;
  return '+' || d;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare p text := public.norm_phone(new.raw_user_meta_data->>'phone');
begin
  -- libère un numéro bloqué par une inscription jamais confirmée
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '1 hour'
    and id in (select user_id from public.subscriptions where phone = p);
  insert into public.subscriptions(user_id, phone) values (new.id, p);
  return new;
end $$;

-- Pour les comptes Google (numéro demandé après connexion, non modifiable ensuite)
create function public.set_phone(p text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.norm_phone(p) is null then raise exception 'PHONE_INVALID'; end if;
  update public.subscriptions set phone = public.norm_phone(p) where user_id = auth.uid() and phone is null;
end $$;

create function public.require_phone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.subscriptions where user_id = new.owner_id and phone is not null) then
    raise exception 'PHONE_REQUIRED';
  end if;
  return new;
end $$;
create trigger restaurants_phone before insert on public.restaurants
  for each row execute function public.require_phone();
