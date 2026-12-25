-- ============================================================================
-- AUREL Studio — Row Level Security Policies (Supabase Best Practices)
--   - Private security definer helpers in non-exposed `private` schema
--   - `(select auth.uid())` wrapped calls for initPlan caching
--   - Strict separation between public content, staff ops, and private media
-- ============================================================================

create schema if not exists private;

create or replace function private.is_staff()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.users
    where auth_uid = (select auth.uid())
      and is_active = true
      and role in ('admin', 'editor', 'viewer')
  );
$$;

create or replace function private.is_editor_or_admin()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.users
    where auth_uid = (select auth.uid())
      and is_active = true
      and role in ('admin', 'editor')
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.users
    where auth_uid = (select auth.uid())
      and is_active = true
      and role = 'admin'
  );
$$;

revoke execute on function private.is_staff() from PUBLIC, anon, authenticated;
revoke execute on function private.is_editor_or_admin() from PUBLIC, anon, authenticated;
revoke execute on function private.is_admin() from PUBLIC, anon, authenticated;

-- Enable & force RLS on all tables
alter table public.users enable row level security;
alter table public.clients enable row level security;
alter table public.enquiries enable row level security;
alter table public.bookings enable row level security;
alter table public.quotations enable row level security;
alter table public.services enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.project_media enable row level security;
alter table public.films enable row level security;
alter table public.client_galleries enable row level security;
alter table public.albums enable row level security;
alter table public.photographs enable row level security;
alter table public.favourites enable row level security;
alter table public.photograph_selections enable row level security;
alter table public.testimonials enable row level security;
alter table public.website_settings enable row level security;
alter table public.activity_logs enable row level security;

-- Public read-only tables (published rows only)
create policy services_public_read on public.services
  for select to anon, authenticated
  using (status = 'published' or (select private.is_staff()));

create policy services_staff_write on public.services
  for all to authenticated
  using ((select private.is_editor_or_admin()))
  with check ((select private.is_editor_or_admin()));

create policy projects_public_read on public.portfolio_projects
  for select to anon, authenticated
  using (status = 'published' or (select private.is_staff()));

create policy projects_staff_write on public.portfolio_projects
  for all to authenticated
  using ((select private.is_editor_or_admin()))
  with check ((select private.is_editor_or_admin()));

create policy project_media_public_read on public.project_media
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.portfolio_projects p
      where p.id = project_id and (p.status = 'published' or (select private.is_staff()))
    )
  );

create policy project_media_staff_write on public.project_media
  for all to authenticated
  using ((select private.is_editor_or_admin()))
  with check ((select private.is_editor_or_admin()));

create policy films_public_read on public.films
  for select to anon, authenticated
  using (status = 'published' or (select private.is_staff()));

create policy films_staff_write on public.films
  for all to authenticated
  using ((select private.is_editor_or_admin()))
  with check ((select private.is_editor_or_admin()));

create policy testimonials_public_read on public.testimonials
  for select to anon, authenticated
  using (status = 'published' or (select private.is_staff()));

create policy testimonials_staff_write on public.testimonials
  for all to authenticated
  using ((select private.is_editor_or_admin()))
  with check ((select private.is_editor_or_admin()));

create policy settings_public_read on public.website_settings
  for select to anon, authenticated
  using (key in ('brand', 'hero_slides', 'about', 'contact', 'social', 'seo'));

create policy settings_admin_write on public.website_settings
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Public enquiry submission (insert-only; no read for anon)
create policy enquiries_anon_insert on public.enquiries
  for insert to anon, authenticated
  with check (status = 'new');

create policy enquiries_staff_manage on public.enquiries
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));

-- Strictly staff-only operational tables
create policy users_admin_manage on public.users
  for all to authenticated
  using ((select private.is_admin()) or auth_uid = (select auth.uid()))
  with check ((select private.is_admin()));

create policy clients_staff_only on public.clients
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));

create policy bookings_staff_only on public.bookings
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));

create policy quotations_staff_only on public.quotations
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));

create policy activity_logs_admin_read on public.activity_logs
  for select to authenticated
  using ((select private.is_admin()));

-- Private client galleries: accessed by staff OR via server-side service role after gallery password verification
create policy galleries_staff_only on public.client_galleries
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));

create policy albums_staff_only on public.albums
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));

create policy photographs_staff_only on public.photographs
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));

create policy favourites_staff_only on public.favourites
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));

create policy selections_staff_only on public.photograph_selections
  for all to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_editor_or_admin()));
