# AUREL Studio — System Architecture & Implementation Roadmap

## 1. Creative Vision & Design System
- **Identity**: Configurable brand (default: **AUREL Studio**) with editorial warmth — luxury lifestyle magazine meets independent fine-art photography exhibition.
- **Palette Tokens** (CSS custom properties dynamically populated from `website_settings`):
  - Warm Ivory (`--color-ivory`): `#F5F2EB`
  - Charcoal (`--color-charcoal`): `#202420`
  - Muted Olive (`--color-olive`): `#747D64`
  - Soft Stone (`--color-stone`): `#D8D2C8`
  - Pure White (`--color-surface`): `#FFFFFF`
- **Typography**: `Cormorant Garamond` (editorial display serif) paired with `DM Sans` (clean contemporary sans-serif).
- **Texture**: Subtle SVG noise film-grain overlay, asymmetric magazine spreads, full-bleed photography, sharp architectural edges (0–2px radius).

## 2. Technology Stack
- **Frontend & Backend**: Next.js 14 (App Router, TypeScript, React 18) — Node 18.13+ compatible.
- **Styling**: Tailwind CSS 3.4 with semantic design tokens and reduced-motion utilities.
- **Database (Local Runtime)**: `sql.js` (pure WASM SQLite persisted to `data/aurel-studio.db`) — zero native build dependencies, full relational SQL with foreign keys and transactions.
- **Database (Production Cloud)**: Complete Supabase PostgreSQL migrations in `supabase/migrations/` with Row Level Security (RLS), private security definer helpers, indexed policy columns, and private storage bucket policies.
- **Private Media Vault**: Local files stored outside `/public` in `storage/private/`, delivered strictly through HMAC-SHA256 time-limited signed URLs (`/api/media/[id]`).
- **Validation & Security**: Zod schemas, scrypt password hashing (`crypto.scryptSync` + `timingSafeEqual`), HttpOnly signed session cookies, rate limiting, magic-byte file upload validation, HTML escaping/sanitization, and administrative audit logs.
- **Document & Archive Export**: `jsPDF` (quotation PDFs), `jszip` (selected/album gallery downloads), `qrcode` (gallery sharing QR codes).

## 3. Core Database Schema (17 Entities)
1. `users` — Studio staff accounts with RBAC roles (`admin`, `editor`, `viewer`)
2. `clients` — Client profiles linked to enquiries, bookings, galleries, quotations
3. `enquiries` — Inbound leads with pipeline status (`new`, `contacted`, `quotation_sent`, `confirmed`, `in_progress`, `delivered`)
4. `bookings` — Confirmed events, follow-ups, editing deadlines, delivery dates
5. `quotations` — Custom packages, itemized pricing, discounts, taxes, PDF export metadata
6. `services` — Editable service catalog, inclusions, FAQs, pricing guide
7. `portfolio_projects` — Public stories & case studies (draft/published)
8. `project_media` — Ordered story & portfolio photographs with alt text, aspect ratio, AI tags
9. `films` — Cinematic film collection (YouTube/Vimeo embeds & thumbnails)
10. `client_galleries` — Private delivery galleries with hashed passwords, expiry, watermark & download flags
11. `albums` — Multi-album organization inside private galleries
12. `photographs` — Private gallery media records with SHA-256 content hash for duplicate detection
13. `favourites` — Client-hearted photographs
14. `photograph_selections` — Print/edit selections with client notes and submission timestamps
15. `testimonials` — Client experiences (explicitly marked when demonstration content)
16. `website_settings` — Studio branding, palette, hero slides, about content, contact, SEO
17. `activity_logs` — Administrative & client delivery audit trail

## 4. Modular AI Layer (`src/lib/ai/`)
- Pluggable architecture supporting **Local Studio Intelligence** (zero external API keys required) and optional **OpenAI / Gemini API** providers when configured via `.env`.
- Capabilities: editable photo captions, descriptive tags, project narrative drafts, SEO metadata, social captions, SHA-256 + similarity duplicate detection, auto-categorization, natural-language media search.

## 5. Implementation Roadmap
1. Scaffold Next.js 14 workspace, Tailwind design system, and environment config.
2. Generate cohesive, art-directed editorial photography assets (public portfolio + private vault demo photos).
3. Implement SQLite (`sql.js`) engine, full schema, realistic seeded studio data, and Supabase Postgres migrations.
4. Implement security core: auth, RBAC, scrypt, signed URLs, rate limiter, upload validator, audit logger.
5. Build public editorial website (`/`, `/portfolio`, `/stories/[slug]`, `/films`, `/about`, `/services`, `/contact`, SEO routes).
6. Build private client gallery experience (`/gallery/[slug]`) with password gate, albums, lightbox, favorites, selections, comments, QR/WhatsApp sharing, ZIP downloads.
7. Build studio management dashboard (`/admin`) covering Overview, CRM Kanban, Galleries + bulk upload, CMS + preview, Calendar, Quotations + PDF, AI Assistant, and Audit Logs.
8. Run typecheck, production build, and live end-to-end API & UI verification.
