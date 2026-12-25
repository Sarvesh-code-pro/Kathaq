grant usage on schema private to authenticated;
grant execute on function private.is_staff() to authenticated;
grant execute on function private.is_editor_or_admin() to authenticated;
grant execute on function private.is_admin() to authenticated;

drop policy if exists services_public_read on public.services;
create policy services_anon_read on public.services for select to anon using (status = 'published');
create policy services_auth_read on public.services for select to authenticated using (status = 'published' or (select private.is_staff()));

drop policy if exists projects_public_read on public.portfolio_projects;
create policy projects_anon_read on public.portfolio_projects for select to anon using (status = 'published');
create policy projects_auth_read on public.portfolio_projects for select to authenticated using (status = 'published' or (select private.is_staff()));

drop policy if exists project_media_public_read on public.project_media;
create policy project_media_anon_read on public.project_media for select to anon
  using (exists (select 1 from public.portfolio_projects p where p.id = project_id and p.status = 'published'));
create policy project_media_auth_read on public.project_media for select to authenticated
  using (exists (select 1 from public.portfolio_projects p where p.id = project_id and (p.status = 'published' or (select private.is_staff()))));

drop policy if exists films_public_read on public.films;
create policy films_anon_read on public.films for select to anon using (status = 'published');
create policy films_auth_read on public.films for select to authenticated using (status = 'published' or (select private.is_staff()));

drop policy if exists testimonials_public_read on public.testimonials;
create policy testimonials_anon_read on public.testimonials for select to anon using (status = 'published');
create policy testimonials_auth_read on public.testimonials for select to authenticated using (status = 'published' or (select private.is_staff()));
