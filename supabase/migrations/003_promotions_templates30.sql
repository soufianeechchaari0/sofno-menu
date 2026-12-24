-- Sofno Menu : 30 modèles et promotions

-- 1) 30 modèles de design (t1 à t30)
alter table public.restaurants drop constraint if exists restaurants_template_id_check;
alter table public.restaurants
  add constraint restaurants_template_id_check check (template_id ~ '^t([1-9]|[12][0-9]|30)$');

-- 2) Promotions : pourcentage, prix fixe ou simple bannière
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  kind text not null check (kind in ('percent','price','banner')),
  value numeric(10,2) not null default 0 check (value >= 0),
  banner_text text check (char_length(banner_text) <= 200),
  scope text not null default 'all' check (scope in ('all','category','items')),
  category_id uuid references public.categories on delete cascade,
  item_ids uuid[] not null default '{}',
  ends_on date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind = 'banner' or value > 0),
  check (kind <> 'percent' or value <= 100)
);
create index on public.promotions(restaurant_id);
alter table public.promotions enable row level security;

create policy "owner manages promotions" on public.promotions for all to authenticated
  using (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()))
  with check (restaurant_id in (select id from public.restaurants where owner_id = auth.uid()));

create policy "public reads active promotions" on public.promotions for select to anon, authenticated
  using (active
         and (ends_on is null or ends_on >= current_date)
         and restaurant_id in (select id from public.restaurants where published));
