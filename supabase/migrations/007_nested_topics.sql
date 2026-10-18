-- Run after 006_portfolio_demo.sql.
-- Adds parent-child relationships between topics. Safe to run more than once.

alter table public.topics
  add column if not exists parent_topic_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'topics_parent_topic_id_fkey'
  ) then
    alter table public.topics
      add constraint topics_parent_topic_id_fkey
      foreign key (parent_topic_id) references public.topics(id) on delete restrict;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'topics_parent_not_self'
  ) then
    alter table public.topics
      add constraint topics_parent_not_self
      check (parent_topic_id is null or parent_topic_id <> id);
  end if;
end $$;

create index if not exists idx_topics_parent
  on public.topics (parent_topic_id, last_activity_at desc);

create or replace function public.enforce_topic_parent()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  parent_user_id uuid;
begin
  if new.parent_topic_id is null then
    return new;
  end if;

  select user_id into parent_user_id
  from public.topics
  where id = new.parent_topic_id;

  if parent_user_id is null or parent_user_id <> new.user_id then
    raise exception 'parent topic must belong to the same user';
  end if;

  if new.id = new.parent_topic_id then
    raise exception 'a topic cannot be its own parent';
  end if;

  if exists (
    with recursive ancestors(id, parent_topic_id) as (
      select id, parent_topic_id
      from public.topics
      where id = new.parent_topic_id
      union
      select topic.id, topic.parent_topic_id
      from public.topics topic
      join ancestors on topic.id = ancestors.parent_topic_id
    )
    select 1 from ancestors where id = new.id
  ) then
    raise exception 'topic parent assignment would create a cycle';
  end if;

  return new;
end;
$$;

drop trigger if exists topics_enforce_parent on public.topics;
create trigger topics_enforce_parent
before insert or update of parent_topic_id, user_id on public.topics
for each row execute procedure public.enforce_topic_parent();
