-- Langues du menu, devise, infos Google Maps et traductions automatiques
alter table public.restaurants add column if not exists menu_language text not null default 'da' check (menu_language in ('da','fr','ar','en'));
alter table public.restaurants add column if not exists languages text[] not null default '{}';
alter table public.restaurants add column if not exists currency text not null default 'MAD' check (currency in ('MAD','EUR','USD'));
alter table public.restaurants add column if not exists address text check (char_length(address) <= 300);
alter table public.restaurants add column if not exists place_id text check (char_length(place_id) <= 200);
alter table public.categories add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.items add column if not exists translations jsonb not null default '{}'::jsonb;
