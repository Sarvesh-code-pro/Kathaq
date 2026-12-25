-- ============================================================================
-- AUREL Studio — Storage Buckets & Updated-At Triggers
-- ============================================================================

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_updated_at before update on public.users
  for each row execute function private.touch_updated_at();

create trigger clients_updated_at before update on public.clients
  for each row execute function private.touch_updated_at();

create trigger enquiries_updated_at before update on public.enquiries
  for each row execute function private.touch_updated_at();

create trigger bookings_updated_at before update on public.bookings
  for each row execute function private.touch_updated_at();

create trigger quotations_updated_at before update on public.quotations
  for each row execute function private.touch_updated_at();

create trigger services_updated_at before update on public.services
  for each row execute function private.touch_updated_at();

create trigger portfolio_projects_updated_at before update on public.portfolio_projects
  for each row execute function private.touch_updated_at();

create trigger films_updated_at before update on public.films
  for each row execute function private.touch_updated_at();

create trigger client_galleries_updated_at before update on public.client_galleries
  for each row execute function private.touch_updated_at();

create trigger photograph_selections_updated_at before update on public.photograph_selections
  for each row execute function private.touch_updated_at();

-- Storage buckets (Supabase)
insert into storage.buckets (id, name, public)
values ('studio-portfolio', 'studio-portfolio', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('client-galleries', 'client-galleries', false)
on conflict (id) do nothing;

-- Public portfolio bucket: anyone can view, only staff can upload/delete
create policy portfolio_bucket_public_read on storage.objects
  for select using (bucket_id = 'studio-portfolio');

create policy portfolio_bucket_staff_write on storage.objects
  for insert to authenticated
  with check (bucket_id = 'studio-portfolio' and (select private.is_editor_or_admin()));

create policy portfolio_bucket_staff_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'studio-portfolio' and (select private.is_admin()));

-- Private client gallery bucket: NO public read; signed URLs generated server-side only
create policy private_galleries_staff_access on storage.objects
  for all to authenticated
  using (bucket_id = 'client-galleries' and (select private.is_staff()))
  with check (bucket_id = 'client-galleries' and (select private.is_editor_or_admin()));
