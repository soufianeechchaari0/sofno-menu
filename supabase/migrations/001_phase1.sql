-- Sofno Menu : Phase 1 (compte, essai gratuit, menus, extraction IA)

create table public.subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  status text not null default 'trialing' check (status in ('trialing','active','expired')),
  trial_ends_at timestamptz not null default now() + interval '14 days',
  menu_limit int not null default 1
);

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 50),
  logo_url text,
  whatsapp text,
  maps_url text,
  instagram_url text,
  facebook_url text,
  tiktok_url text,
  primary_color text not null default '#0f7a55' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  is_open boolean not null default true,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.restaurants(owner_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  position int not null default 0
);
create index on public.categories(restaurant_id);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories on delete cascade,
  restaurant_id uuid not null references public.restaurants on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 300),
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  available boolean not null default true,
  position int not null default 0
);
create index on public.items(restaurant_id);

-- Limite d'appels IA par utilisateur
create table public.extractions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.extractions(user_id, created_at);

-- Essai gratuit créé automatiquement à l'inscription
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.subscriptions(user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Limite de menus et essai expiré : appliqués en base
create function public.enforce_menu_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare s public.subscriptions;
begin
  select * into s from public.subscriptions where user_id = new.owner_id;
  if s is null then raise exception 'NO_SUBSCRIPTION'; end if;
  if s.status = 'expired' or (s.status = 'trialing' and s.trial_ends_at < now()) then
    raise exception 'TRIAL_EXPIRED';
  end if;
  if (select count(*) from public.restaurants where owner_id = new.owner_id) >= s.menu_limit then
    raise exception 'MENU_LIMIT';
  end if;
  return new;
end $$;
create trigger restaurants_limit before insert on public.restaurants
  for each row execute function public.enforce_menu_limit();

-- Création atomique d'un menu complet (RLS appliquée : security invoker)
create function public.create_menu(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare rid uuid; cid uuid; c jsonb; i jsonb; ci int := 0; ii int;
begin
  insert into public.restaurants(owner_id, name, slug, logo_url, whatsapp, maps_url,
    instagram_url, facebook_url, tiktok_url, primary_color)
  values (auth.uid(), p->>'name', p->>'slug', nullif(p->>'logo_url',''), nullif(p->>'whatsapp',''),
    nullif(p->>'maps_url',''), nullif(p->>'instagram_url',''), nullif(p->>'facebook_url',''),
    nullif(p->>'tiktok_url',''), p->>'primary_color')
  returning id into rid;

  for c in select value from jsonb_array_elements(p->'categories') loop
    insert into public.categories(restaurant_id, name, position)
      values (rid, c->>'name', ci) returning id into cid;
    ii := 0;
    for i in select value from jsonb_array_elements(c->'items') loop
      insert into public.items(category_id, restaurant_id, name, description, price, position)
        values (cid, rid, i->>'name', coalesce(i->>'description',''), (i->>'price')::numeric, ii);
      ii := ii + 1;
    end loop;
    ci := ci + 1;
  end loop;
  return rid;
end $$;

-- RLS
alter table public.subscriptions enable row level security;
alter table public.restaurants enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.extractions enable row level security;

create policy "own subscription" on public.subscriptions for select to authenticated
  using (user_id = auth.uid());

create policy "owner manages restaurant" on public.restaurants for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "public reads published" on public.restaurants for select to anon, authenticated
  using (published);

create policy "owner manages categories" on public.categories for all to authenticated
  using (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()))
  with check (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()));
create policy "public reads categories" on public.categories for select to anon, authenticated
  using (restaurant_id in (select id from public.restaurants where published));

create policy "owner manages items" on public.items for all to authenticated
  using (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()))
  with check (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()));
create policy "public reads items" on public.items for select to anon, authenticated
  using (restaurant_id in (select id from public.restaurants where published));

create policy "own extractions read" on public.extractions for select to authenticated
  using (user_id = auth.uid());
create policy "own extractions insert" on public.extractions for insert to authenticated
  with check (user_id = auth.uid());

-- Stockage des logos : 1 Mo max, images uniquement, dossier = id de l'utilisateur
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 1048576, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
create policy "logos public read" on storage.objects for select using (bucket_id = 'logos');
create policy "logos own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);
