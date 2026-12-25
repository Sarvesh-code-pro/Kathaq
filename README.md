# AUREL Studio — Next-Generation Editorial Photography Platform

A production-ready, full-stack photography studio platform combining an editorial lifestyle website, private client photograph delivery galleries, a studio management dashboard (CRM, galleries, CMS, calendar, quotations), and optional modular AI tools.

## Quick Start

```bash
npm install
npm run dev
```

Open **http://localhost:3000**

### Pre-Seeded Demonstration Access

- **Studio Admin Dashboard**: `/admin/login`
  - Admin: `admin@aurelstudio.com` / `aurel2026`
  - Editor: `studio@aurelstudio.com` / `editor2026`
- **Password-Protected Client Gallery**: `/gallery/elena-and-matteo-2026`
  - Gallery Password: `aurel`
- **Open Proof Gallery (with watermark)**: `/gallery/sofia-and-liam-preview`

> **Note:** Demonstration testimonials are explicitly marked and editable in `/admin/content`.

## Key Features

- **Public Editorial Website**: Rotating hero, alternating featured stories, filterable masonry portfolio with lightbox & keyboard/touch navigation, story pages, YouTube/Vimeo cinema section, about/team/process, 7 services with FAQs, and validated database-backed enquiry form.
- **Private Client Galleries**: Password-gated access (`scrypt`), albums, watermark overlays, favourites, print/album/retouch selection workflow with per-photo notes, final submission, individual & ZIP downloads (via time-limited HMAC-signed `/api/media/[id]` URLs), QR code & WhatsApp sharing, and expiration enforcement.
- **Studio Management Dashboard**: Overview KPIs, Kanban CRM pipeline, Gallery Manager with bulk upload/progress/retry/reordering/cover assignment, Dynamic CMS with live CSS variable brand colors & draft preview, Booking Calendar, Quotation Builder with downloadable PDF export (`jsPDF`), Modular AI Assistant & Duplicate Scanner, and Audit Logs.
- **Security**: `scrypt` password hashing, timing-safe HMAC-signed HttpOnly session cookies, RBAC, expiring signed media URLs, private vault storage outside `/public`, magic-byte file upload validation, rate limiting, `X-Robots-Tag: noindex` & `robots.txt` exclusions on `/admin` and `/gallery`.
- **Database**: Runs out-of-the-box locally using pure-WASM SQLite (`sql.js` persisted to `data/aurel-studio.db`). Complete production PostgreSQL + RLS + storage migrations are provided in `supabase/migrations/`.

## Optional AI Configuration

By default (`AI_PROVIDER=local`), the platform uses a zero-cost deterministic editorial studio analyzer. To connect a live LLM provider, copy `.env.example` to `.env.local` and configure:

```env
AI_PROVIDER=openai # or gemini
OPENAI_API_KEY=...
# or
GEMINI_API_KEY=...
```

## Production Deployment

1. Set strong `AUTH_SECRET` and `MEDIA_SIGNING_SECRET` values in environment variables.
2. Set `NEXT_PUBLIC_SITE_URL` to your canonical domain for accurate sitemap, Open Graph, and QR sharing URLs.
3. For serverless cloud hosting, apply the SQL migrations in `supabase/migrations/` to Supabase PostgreSQL and connect Supabase Storage buckets (`studio-portfolio`, `client-galleries`).
