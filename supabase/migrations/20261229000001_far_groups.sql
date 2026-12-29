-- A group can be marked "tỉnh xa / đi xa" (owner, 29/12/2026): a trip that
-- calls at any company filed in such a group shows as a far trip on the
-- calendar, alongside the old rule (one stop beyond 60km straight-line).
--
-- A column on the group, not on each company: the rider files the far-away
-- customers together already, and flipping one switch marks them all.
-- Worked out when the calendar is read, like the km rule, so nothing is
-- stored on trips; marking or unmarking a group re-labels past trips too.

alter table public.company_groups
  add column is_far boolean not null default false;
