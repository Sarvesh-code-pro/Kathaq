export type UserRole = 'admin' | 'editor' | 'viewer';

export type EnquiryStatus =
  | 'new'
  | 'contacted'
  | 'quotation_sent'
  | 'confirmed'
  | 'in_progress'
  | 'delivered'
  | 'archived';

export type BookingCategory = 'event' | 'follow_up' | 'editing' | 'delivery' | 'meeting';
export type BookingStatus = 'tentative' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'expired';
export type ContentStatus = 'draft' | 'published';
export type GalleryStatus = 'draft' | 'active' | 'archived';

export interface StaffUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  title: string | null;
  avatar_url: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface ClientRecord {
  id: number;
  full_name: string;
  partner_name: string | null;
  email: string;
  phone: string | null;
  location: string | null;
  source: string;
  internal_notes: string;
  created_at: string;
  updated_at: string;
}

export interface EnquiryRecord {
  id: number;
  client_id: number | null;
  name: string;
  email: string;
  phone: string | null;
  event_type: string;
  event_date: string | null;
  location: string | null;
  required_services: string[];
  estimated_budget: string | null;
  message: string | null;
  status: EnquiryStatus;
  follow_up_date: string | null;
  internal_notes: string;
  assigned_to: number | null;
  created_at: string;
  updated_at: string;
}

export interface BookingRecord {
  id: number;
  client_id: number | null;
  enquiry_id: number | null;
  title: string;
  category: BookingCategory;
  event_type: string | null;
  event_date: string;
  end_date: string | null;
  location: string | null;
  status: BookingStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface QuotationItem {
  id: string;
  title: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface QuotationRecord {
  id: number;
  quote_number: string;
  client_id: number | null;
  enquiry_id: number | null;
  client_name: string;
  client_email: string;
  event_type: string | null;
  event_date: string | null;
  currency: string;
  items: QuotationItem[];
  subtotal: number;
  discount_type: 'fixed' | 'percent';
  discount_value: number;
  tax_percent: number;
  total: number;
  valid_until: string | null;
  notes: string;
  status: QuotationStatus;
  created_at: string;
  updated_at: string;
}

export interface ServiceFaq {
  question: string;
  answer: string;
}

export interface ServiceRecord {
  id: number;
  slug: string;
  title: string;
  tagline: string | null;
  description: string;
  cover_image: string | null;
  starting_price: number | null;
  inclusions: string[];
  faqs: ServiceFaq[];
  sort_order: number;
  status: ContentStatus;
  created_at: string;
  updated_at: string;
}

export interface EditorialSection {
  heading: string;
  body: string;
}

export interface ProjectMediaRecord {
  id: number;
  project_id: number;
  image_url: string;
  alt_text: string;
  caption: string;
  aspect_ratio: 'landscape' | 'portrait' | 'square' | 'wide';
  layout_variant: 'full' | 'left' | 'right' | 'pair';
  ai_tags: string[];
  sort_order: number;
}

export interface PortfolioProjectRecord {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  couple_or_client: string | null;
  category: string;
  location: string | null;
  event_date: string | null;
  cover_image: string;
  excerpt: string | null;
  story_intro: string | null;
  editorial_body: EditorialSection[];
  is_featured: boolean;
  status: ContentStatus;
  seo_title: string | null;
  seo_description: string | null;
  social_caption: string | null;
  tags: string[];
  sort_order: number;
  created_at: string;
  updated_at: string;
  media?: ProjectMediaRecord[];
}

export interface FilmRecord {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  category: string;
  location: string | null;
  event_date: string | null;
  duration: string | null;
  provider: 'youtube' | 'vimeo';
  video_url: string;
  thumbnail_url: string;
  description: string | null;
  is_featured: boolean;
  status: ContentStatus;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ClientGalleryRecord {
  id: number;
  slug: string;
  client_id: number | null;
  title: string;
  couple_or_client: string;
  event_name: string | null;
  event_date: string | null;
  location: string | null;
  cover_photo_id: number | null;
  cover_fallback_url: string | null;
  has_password: boolean;
  allow_downloads: boolean;
  allow_album_downloads: boolean;
  watermark_enabled: boolean;
  watermark_text: string;
  expires_at: string | null;
  selection_limit: number | null;
  selection_submitted: boolean;
  selection_submitted_at: string | null;
  selection_note: string;
  status: GalleryStatus;
  view_count: number;
  photo_count?: number;
  favourite_count?: number;
  selection_count?: number;
  created_at: string;
  updated_at: string;
}

export interface AlbumRecord {
  id: number;
  gallery_id: number;
  name: string;
  description: string;
  sort_order: number;
  photo_count?: number;
}

export interface PhotographRecord {
  id: number;
  gallery_id: number;
  album_id: number | null;
  filename: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  aspect_ratio: string;
  content_hash: string | null;
  caption: string;
  ai_tags: string[];
  ai_category: string | null;
  sort_order: number;
  preview_url?: string;
  download_url?: string;
  is_favourite?: boolean;
  is_selected?: boolean;
  selection_comment?: string;
  selection_purpose?: 'album' | 'print' | 'retouch';
  created_at: string;
}

export interface TestimonialRecord {
  id: number;
  client_name: string;
  event_label: string | null;
  location: string | null;
  quote: string;
  photo_url: string | null;
  is_demo: boolean;
  status: ContentStatus;
  sort_order: number;
}

export interface HeroSlide {
  id: string;
  image_url: string;
  alt: string;
  label: string;
  location: string;
  headline: string;
  supporting_text: string;
}

export interface StudioBrandSettings {
  name: string;
  tagline: string;
  logo_text: string;
  logo_url: string;
  colors: {
    ivory: string;
    charcoal: string;
    olive: string;
    stone: string;
    surface: string;
  };
  final_cta_headline: string;
  final_cta_text: string;
  hero_headline: string;
  hero_supporting_text: string;
}

export interface StudioAboutSettings {
  lead_name: string;
  lead_role: string;
  portrait_image: string;
  bts_image: string;
  philosophy_title: string;
  philosophy_body: string;
  biography: string;
  approach_steps: { step: string; title: string; body: string }[];
  team: { name: string; role: string; bio: string; image: string }[];
}

export interface StudioContactSettings {
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  hours: string;
  instagram: string;
  vimeo: string;
  pinterest: string;
}

export interface StudioSeoSettings {
  site_title: string;
  title_template: string;
  default_description: string;
  og_image: string;
}

export interface WebsiteSettingsBundle {
  brand: StudioBrandSettings;
  hero_slides: HeroSlide[];
  about: StudioAboutSettings;
  contact: StudioContactSettings;
  seo: StudioSeoSettings;
}

export interface ActivityLogRecord {
  id: number;
  actor_user_id: number | null;
  actor_label: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}
