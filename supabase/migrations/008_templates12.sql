alter table public.restaurants drop constraint if exists restaurants_template_id_check;
alter table public.restaurants add constraint restaurants_template_id_check check (template_id ~ '^t([1-9]|1[0-2])$');
