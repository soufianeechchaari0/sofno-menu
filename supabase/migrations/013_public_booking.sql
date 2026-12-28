-- Réservation depuis le menu public : arrive « en attente » dans /admin/reservations.
create or replace function public.book_table(p_rid uuid, p_name text, p_phone text, p_party int, p_at timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from restaurants where id = p_rid and published) then raise exception 'NOT_FOUND'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 80 or coalesce(p_phone, '') !~ '^[0-9+ ]{8,20}$'
     or p_party is null or p_party not between 1 and 30 or p_at is null or p_at not between now() and now() + interval '90 days' then raise exception 'BAD_INPUT'; end if;
  if (select count(*) from reservations where restaurant_id = p_rid and phone = p_phone and status = 'pending') >= 3
     or (select count(*) from reservations where restaurant_id = p_rid and created_at > now() - interval '1 hour') >= 30 then raise exception 'TOO_MANY'; end if;
  insert into reservations(restaurant_id, guest_name, phone, party_size, starts_at) values (p_rid, trim(p_name), p_phone, p_party, p_at);
end $$;
revoke all on function public.book_table(uuid, text, text, int, timestamptz) from public;
grant execute on function public.book_table(uuid, text, text, int, timestamptz) to anon, authenticated;
