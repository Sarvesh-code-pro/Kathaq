create index if not exists activity_logs_actor_user_id_idx on public.activity_logs (actor_user_id);
create index if not exists bookings_enquiry_id_idx on public.bookings (enquiry_id);
create index if not exists enquiries_assigned_to_idx on public.enquiries (assigned_to);
create index if not exists favourites_photograph_id_idx on public.favourites (photograph_id);
create index if not exists photograph_selections_photograph_id_idx on public.photograph_selections (photograph_id);
create index if not exists quotations_enquiry_id_idx on public.quotations (enquiry_id);
