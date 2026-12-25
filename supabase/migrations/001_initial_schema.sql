-- ============================================================================
-- AUREL Studio — Production PostgreSQL Schema (Supabase Compatible)
-- Follows Supabase Postgres Best Practices:
--   - bigint generated always as identity primary keys
--   - Explicit foreign key indexes & partial indexes for hot paths
--   - Strict check constraints and UTC timestamptz columns
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Studio Users (linked to Supabase auth.users in production)
create table if not exists public.users (
  id bigint generated always as identity primary key,
  auth_uid uuid unique,
  email text not null unique,
  name text not null,
  role text not null default 'editor' check (role in ('admin', 'editor', 'viewer')),
  title text,
  password_hash text,
  avatar_url text,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Clients
create table if not exists public.clients (
  id bigint generated always as identity primary key,
  full_name text not null,
  partner_name text,
  email text not null,
  phone text,
  location text,
  source text default 'website',
  internal_notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists clients_email_idx on public.clients (email);

-- 3. Enquiries (CRM Pipeline)
create table if not exists public.enquiries (
  id bigint generated always as identity primary key,
  client_id bigint references public.clients (id) on delete set null,
  name text not null,
  email text not null,
  phone text,
  event_type text not null,
  event_date date,
  location text,
  required_services jsonb not null default '[]'::jsonb,
  estimated_budget text,
  message text,
  status text not null default 'new' check (status in ('new', 'contacted', 'quotation_sent', 'confirmed', 'in_progress', 'delivered', 'archived')),
  follow_up_date date,
  internal_notes text default '',
  assigned_to bigint references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists enquiries_status_idx on public.enquiries (status);
create index if not exists enquiries_client_id_idx on public.enquiries (client_id);
create index if not exists enquiries_event_date_idx on public.enquiries (event_date);

-- 4. Bookings & Studio Calendar
create table if not exists public.bookings (
  id bigint generated always as identity primary key,
  client_id bigint references public.clients (id) on delete set null,
  enquiry_id bigint references public.enquiries (id) on delete set null,
  title text not null,
  category text not null default 'event' check (category in ('event', 'follow_up', 'editing', 'delivery', 'meeting')),
  event_type text,
  event_date date not null,
  end_date date,
  location text,
  status text not null default 'confirmed' check (status in ('tentative', 'confirmed', 'in_progress', 'completed', 'cancelled')),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bookings_event_date_idx on public.bookings (event_date);
create index if not exists bookings_client_id_idx on public.bookings (client_id);

-- 5. Quotations
create table if not exists public.quotations (
  id bigint generated always as identity primary key,
  quote_number text not null unique,
  client_id bigint references public.clients (id) on delete set null,
  enquiry_id bigint references public.enquiries (id) on delete set null,
  client_name text not null,
  client_email text not null,
  event_type text,
  event_date date,
  currency text not null default 'USD',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12, 2) not null default 0,
  discount_type text not null default 'fixed' check (discount_type in ('fixed', 'percent')),
  discount_value numeric(12, 2) not null default 0,
  tax_percent numeric(5, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  valid_until date,
  notes text default '',
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists quotations_client_id_idx on public.quotations (client_id);
create index if not exists quotations_status_idx on public.quotations (status);

-- 6. Services
create table if not exists public.services (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  tagline text,
  description text not null,
  cover_image text,
  starting_price numeric(12, 2),
  inclusions jsonb not null default '[]'::jsonb,
  faqs jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  status text not null default 'published' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Portfolio Projects & Stories
create table if not exists public.portfolio_projects (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  subtitle text,
  couple_or_client text,
  category text not null,
  location text,
  event_date text,
  cover_image text not null,
  excerpt text,
  story_intro text,
  editorial_body jsonb not null default '[]'::jsonb,
  is_featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published')),
  seo_title text,
  seo_description text,
  social_caption text,
  tags jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists portfolio_projects_status_idx on public.portfolio_projects (status, sort_order);
create index if not exists portfolio_projects_category_idx on public.portfolio_projects (category) where status = 'published';

-- 8. Project Media
create table if not exists public.project_media (
  id bigint generated always as identity primary key,
  project_id bigint not null references public.portfolio_projects (id) on delete cascade,
  image_url text not null,
  alt_text text not null default '',
  caption text default '',
  aspect_ratio text not null default 'landscape' check (aspect_ratio in ('landscape', 'portrait', 'square', 'wide')),
  layout_variant text not null default 'full' check (layout_variant in ('full', 'left', 'right', 'pair')),
  ai_tags jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists project_media_project_id_idx on public.project_media (project_id, sort_order);

-- 9. Films
create table if not exists public.films (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  subtitle text,
  category text default 'Wedding Film',
  location text,
  event_date text,
  duration text,
  provider text not null default 'youtube' check (provider in ('youtube', 'vimeo')),
  video_url text not null,
  thumbnail_url text not null,
  description text,
  is_featured boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 10. Private Client Galleries
create table if not exists public.client_galleries (
  id bigint generated always as identity primary key,
  slug text not null unique,
  client_id bigint references public.clients (id) on delete set null,
  title text not null,
  couple_or_client text not null,
  event_name text,
  event_date date,
  location text,
  cover_photo_id bigint,
  cover_fallback_url text,
  password_hash text,
  allow_downloads boolean not null default true,
  allow_album_downloads boolean not null default true,
  watermark_enabled boolean not null default false,
  watermark_text text default 'AUREL STUDIO',
  expires_at date,
  selection_limit integer,
  selection_submitted boolean not null default false,
  selection_submitted_at timestamptz,
  selection_note text default '',
  status text not null default 'active' check (status in ('draft', 'active', 'archived')),
  view_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists client_galleries_client_id_idx on public.client_galleries (client_id);
create index if not exists client_galleries_status_idx on public.client_galleries (status);

-- 11. Albums inside Client Galleries
create table if not exists public.albums (
  id bigint generated always as identity primary key,
  gallery_id bigint not null references public.client_galleries (id) on delete cascade,
  name text not null,
  description text default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists albums_gallery_id_idx on public.albums (gallery_id, sort_order);

-- 12. Private Photographs
create table if not exists public.photographs (
  id bigint generated always as identity primary key,
  gallery_id bigint not null references public.client_galleries (id) on delete cascade,
  album_id bigint references public.albums (id) on delete set null,
  filename text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  width integer,
  height integer,
  aspect_ratio text default 'landscape',
  content_hash text,
  caption text default '',
  ai_tags jsonb not null default '[]'::jsonb,
  ai_category text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists photographs_gallery_id_idx on public.photographs (gallery_id, sort_order);
create index if not exists photographs_album_id_idx on public.photographs (album_id);
create index if not exists photographs_content_hash_idx on public.photographs (content_hash);

-- 13. Favourites
create table if not exists public.favourites (
  id bigint generated always as identity primary key,
  gallery_id bigint not null references public.client_galleries (id) on delete cascade,
  photograph_id bigint not null references public.photographs (id) on delete cascade,
  collection_name text not null default 'Favourites',
  created_at timestamptz not null default now(),
  unique (gallery_id, photograph_id)
);
create index if not exists favourites_gallery_id_idx on public.favourites (gallery_id);

-- 14. Photograph Selections (Print/Edit Approval Workflow)
create table if not exists public.photograph_selections (
  id bigint generated always as identity primary key,
  gallery_id bigint not null references public.client_galleries (id) on delete cascade,
  photograph_id bigint not null references public.photographs (id) on delete cascade,
  comment text default '',
  purpose text not null default 'album' check (purpose in ('album', 'print', 'retouch')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (gallery_id, photograph_id)
);
create index if not exists photograph_selections_gallery_id_idx on public.photograph_selections (gallery_id);

-- 15. Testimonials
create table if not exists public.testimonials (
  id bigint generated always as identity primary key,
  client_name text not null,
  event_label text,
  location text,
  quote text not null,
  photo_url text,
  is_demo boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 16. Website Settings (Key-Value JSON Store)
create table if not exists public.website_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- 17. Activity & Administrative Audit Logs
create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  actor_user_id bigint references public.users (id) on delete set null,
  actor_label text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);
create index if not exists activity_logs_created_at_idx on public.activity_logs (created_at desc);
