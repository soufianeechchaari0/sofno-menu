-- Sofno Menu : 10 modèles de design au choix du restaurateur
alter table public.restaurants
  add column template_id text not null default 't1'
  check (template_id in ('t1','t2','t3','t4','t5','t6','t7','t8','t9','t10'));
