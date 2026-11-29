-- Company groups: a named folder a company may sit in, at most one each.
--
-- A table rather than a text column on companies, the rider's choice
-- (29/11/2026): a group can exist before anything is filed in it ("tạo
-- nhanh"), and renaming it is one row, not every company.
--
-- Owner-only, like trips: a group is how one rider organises their own list.
-- There is no is_public branch, even though a company in it may be public.

create table public.company_groups (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Target of the composite foreign key below.
  unique (id, user_id)
);

-- One name per rider, ignoring case and surrounding spaces. Unlike company
-- names this can be a real index: the table is new, so nothing breaks it.
-- The app also collapses inner runs of spaces before saving.
create unique index company_groups_user_name_key
  on public.company_groups (user_id, lower(btrim(name)));

create trigger company_groups_set_updated_at
  before update on public.company_groups
  for each row execute function public.set_updated_at();

alter table public.company_groups enable row level security;

create policy company_groups_select_own on public.company_groups
  for select to authenticated
  using (user_id = auth.uid());

create policy company_groups_insert_own on public.company_groups
  for insert to authenticated
  with check (user_id = auth.uid());

create policy company_groups_update_own on public.company_groups
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy company_groups_delete_own on public.company_groups
  for delete to authenticated
  using (user_id = auth.uid());

-- Granted here rather than relying on the project setting "Grant API access to
-- new tables automatically": a project created without it would otherwise
-- fail with "permission denied" and nothing in the repo would say why.
grant select, insert, update, delete on public.company_groups to authenticated;

-- ---------------------------------------------------------------------------
-- companies.group_id
--
-- The foreign key is composite, (group_id, user_id) → (id, user_id), so a
-- company can only be filed in a group of the SAME owner. A plain key on
-- group_id would accept any group id a client sent: foreign-key checks ignore
-- RLS.
--
-- Deleting a group sets only group_id back to null (the column list after
-- SET NULL, Postgres 15+); the companies stay, ungrouped.
-- ---------------------------------------------------------------------------

alter table public.companies
  add column group_id uuid;

alter table public.companies
  add constraint companies_group_same_owner
  foreign key (group_id, user_id)
  references public.company_groups (id, user_id)
  on delete set null (group_id);

create index companies_group_id_idx on public.companies (group_id);
