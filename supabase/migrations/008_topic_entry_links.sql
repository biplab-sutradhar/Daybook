-- Run after 007_nested_topics.sql.
-- Links topic entries and retains a readable preview when a target note is deleted.
-- Safe to run more than once.

create table if not exists public.topic_entry_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_entry_id uuid not null references public.topic_entries(id) on delete cascade,
  target_entry_id uuid references public.topic_entries(id) on delete restrict,
  target_preview text not null,
  created_at timestamptz not null default now(),
  constraint topic_entry_links_not_self check (
    target_entry_id is null or source_entry_id <> target_entry_id
  ),
  constraint topic_entry_links_preview_length check (char_length(btrim(target_preview)) between 1 and 140)
);

create unique index if not exists idx_topic_entry_links_pair
  on public.topic_entry_links (source_entry_id, target_entry_id)
  where target_entry_id is not null;
create index if not exists idx_topic_entry_links_target
  on public.topic_entry_links (target_entry_id)
  where target_entry_id is not null;

create or replace function public.enforce_topic_entry_link_owner()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.topic_entries
    where id = new.source_entry_id and user_id = new.user_id
  ) then
    raise exception 'source entry must belong to the same user';
  end if;

  if new.target_entry_id is not null and not exists (
    select 1 from public.topic_entries
    where id = new.target_entry_id and user_id = new.user_id
  ) then
    raise exception 'target entry must belong to the same user';
  end if;

  if new.target_entry_id = new.source_entry_id then
    raise exception 'a note cannot link to itself';
  end if;

  return new;
end;
$$;

create or replace function public.preserve_topic_entry_link_target()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  preview text;
begin
  preview := coalesce(
    nullif(btrim(old.content), ''),
    nullif(btrim(old.items -> 0 ->> 'text'), ''),
    'Deleted note'
  );
  preview := left(regexp_replace(preview, '\s+', ' ', 'g'), 140);

  update public.topic_entry_links
  set target_entry_id = null,
      target_preview = preview
  where target_entry_id = old.id;

  return old;
end;
$$;

drop trigger if exists topic_entry_links_owner on public.topic_entry_links;
create trigger topic_entry_links_owner
before insert or update on public.topic_entry_links
for each row execute procedure public.enforce_topic_entry_link_owner();

drop trigger if exists topic_entries_preserve_link_targets on public.topic_entries;
create trigger topic_entries_preserve_link_targets
before delete on public.topic_entries
for each row execute procedure public.preserve_topic_entry_link_target();

alter table public.topic_entry_links enable row level security;
revoke all on table public.topic_entry_links from anon;
grant select, insert, update, delete on table public.topic_entry_links to authenticated;

drop policy if exists topic_entry_links_owner on public.topic_entry_links;
create policy topic_entry_links_owner on public.topic_entry_links
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
