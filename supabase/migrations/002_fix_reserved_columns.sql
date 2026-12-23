alter table public.events
add column if not exists "end" text not null default '';

alter table public.goals
add column if not exists "desc" text not null default '';

notify pgrst, 'reload schema';
