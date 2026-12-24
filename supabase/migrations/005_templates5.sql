alter table public.restaurants drop constraint if exists restaurants_template_id_check;
update public.restaurants set template_id = 't1' where template_id !~ '^t[1-5]$';
alter table public.restaurants add constraint restaurants_template_id_check check (template_id ~ '^t[1-5]$');
