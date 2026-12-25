import fs from 'fs';
import path from 'path';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { hashPassword, sha256Hex } from '../security';

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS ? path.join('/tmp', 'kathaq-data') : path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'aurel-studio.db');
const PRIVATE_STORAGE_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'kathaq-storage', 'private')
  : path.join(process.cwd(), 'storage', 'private');

export function getPrivateStorageDir(): string {
  if (!fs.existsSync(PRIVATE_STORAGE_DIR)) {
    fs.mkdirSync(PRIVATE_STORAGE_DIR, { recursive: true });
  }
  return PRIVATE_STORAGE_DIR;
}

let sqlPromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;
let initPromise: Promise<Database> | null = null;

function getWasmBinaryPath(): string {
  const candidates = [
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.cwd(), 'public', 'vendor', 'sql-wasm.wasm'),
    path.join('/var/task', 'public', 'vendor', 'sql-wasm.wasm'),
    path.join('/var/task', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!sqlPromise) {
      const wasmPath = getWasmBinaryPath();
      let wasmBuf: Buffer | undefined = fs.existsSync(wasmPath) ? fs.readFileSync(wasmPath) : undefined;
      if (!wasmBuf && IS_SERVERLESS) {
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || `https://${process.env.VERCEL_URL || 'kathaq.vercel.app'}`;
        const r = await fetch(`${siteUrl}/vendor/sql-wasm.wasm`);
        if (r.ok) wasmBuf = Buffer.from(await r.arrayBuffer());
      }
      const wasmBinary: ArrayBuffer | undefined = wasmBuf
        ? (wasmBuf.buffer.slice(wasmBuf.byteOffset, wasmBuf.byteOffset + wasmBuf.byteLength) as ArrayBuffer)
        : undefined;
      sqlPromise = initSqlJs(wasmBinary ? { wasmBinary } : undefined);
    }
    const SQL = await sqlPromise;

    let db: Database;
    if (fs.existsSync(DB_PATH)) {
      const fileBuffer = fs.readFileSync(DB_PATH);
      db = new SQL.Database(fileBuffer);
    } else {
      db = new SQL.Database();
    }

    db.run('PRAGMA foreign_keys = ON;');
    ensureSchema(db);
    seedIfEmpty(db);
    migrateBrandToKathaq(db);
    persistDb(db);
    dbInstance = db;
    return db;
  })();

  return initPromise;
}

export function persistDb(db: Database): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const data = db.export();
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, Buffer.from(data));
  fs.renameSync(tempPath, DB_PATH);
}

// Query helpers returning typed plain objects
export function queryAll<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): T[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): T | null {
  const rows = queryAll<T>(db, sql, params);
  return rows[0] ?? null;
}

export function execSql(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): { lastInsertRowId: number; changes: number } {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
  const lastRow = queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id');
  const changesRow = queryOne<{ c: number }>(db, 'SELECT changes() AS c');
  persistDb(db);
  return {
    lastInsertRowId: Number(lastRow?.id ?? 0),
    changes: Number(changesRow?.c ?? 0),
  };
}

export function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return (value as T) ?? fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function ensureSchema(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'editor',
      title TEXT,
      password_hash TEXT NOT NULL,
      avatar_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      partner_name TEXT,
      email TEXT NOT NULL,
      phone TEXT,
      location TEXT,
      source TEXT NOT NULL DEFAULT 'website',
      internal_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      event_type TEXT NOT NULL,
      event_date TEXT,
      location TEXT,
      required_services TEXT NOT NULL DEFAULT '[]',
      estimated_budget TEXT,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      follow_up_date TEXT,
      internal_notes TEXT NOT NULL DEFAULT '',
      assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'event',
      event_type TEXT,
      event_date TEXT NOT NULL,
      end_date TEXT,
      location TEXT,
      status TEXT NOT NULL DEFAULT 'confirmed',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_number TEXT NOT NULL UNIQUE,
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
      client_name TEXT NOT NULL,
      client_email TEXT NOT NULL,
      event_type TEXT,
      event_date TEXT,
      currency TEXT NOT NULL DEFAULT 'USD',
      items TEXT NOT NULL DEFAULT '[]',
      subtotal REAL NOT NULL DEFAULT 0,
      discount_type TEXT NOT NULL DEFAULT 'fixed',
      discount_value REAL NOT NULL DEFAULT 0,
      tax_percent REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      valid_until TEXT,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      tagline TEXT,
      description TEXT NOT NULL,
      cover_image TEXT,
      starting_price REAL,
      inclusions TEXT NOT NULL DEFAULT '[]',
      faqs TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS portfolio_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT,
      couple_or_client TEXT,
      category TEXT NOT NULL,
      location TEXT,
      event_date TEXT,
      cover_image TEXT NOT NULL,
      excerpt TEXT,
      story_intro TEXT,
      editorial_body TEXT NOT NULL DEFAULT '[]',
      is_featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft',
      seo_title TEXT,
      seo_description TEXT,
      social_caption TEXT,
      tags TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES portfolio_projects(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      alt_text TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      aspect_ratio TEXT NOT NULL DEFAULT 'landscape',
      layout_variant TEXT NOT NULL DEFAULT 'full',
      ai_tags TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS films (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT,
      category TEXT NOT NULL DEFAULT 'Wedding Film',
      location TEXT,
      event_date TEXT,
      duration TEXT,
      provider TEXT NOT NULL DEFAULT 'youtube',
      video_url TEXT NOT NULL,
      thumbnail_url TEXT NOT NULL,
      description TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS client_galleries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      couple_or_client TEXT NOT NULL,
      event_name TEXT,
      event_date TEXT,
      location TEXT,
      cover_photo_id INTEGER,
      cover_fallback_url TEXT,
      password_hash TEXT,
      allow_downloads INTEGER NOT NULL DEFAULT 1,
      allow_album_downloads INTEGER NOT NULL DEFAULT 1,
      watermark_enabled INTEGER NOT NULL DEFAULT 0,
      watermark_text TEXT NOT NULL DEFAULT 'KATHAQ',
      expires_at TEXT,
      selection_limit INTEGER,
      selection_submitted INTEGER NOT NULL DEFAULT 0,
      selection_submitted_at TEXT,
      selection_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      view_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS albums (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gallery_id INTEGER NOT NULL REFERENCES client_galleries(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS photographs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gallery_id INTEGER NOT NULL REFERENCES client_galleries(id) ON DELETE CASCADE,
      album_id INTEGER REFERENCES albums(id) ON DELETE SET NULL,
      filename TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      width INTEGER,
      height INTEGER,
      aspect_ratio TEXT NOT NULL DEFAULT 'landscape',
      content_hash TEXT,
      caption TEXT NOT NULL DEFAULT '',
      ai_tags TEXT NOT NULL DEFAULT '[]',
      ai_category TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS favourites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gallery_id INTEGER NOT NULL REFERENCES client_galleries(id) ON DELETE CASCADE,
      photograph_id INTEGER NOT NULL REFERENCES photographs(id) ON DELETE CASCADE,
      collection_name TEXT NOT NULL DEFAULT 'Favourites',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (gallery_id, photograph_id)
    );

    CREATE TABLE IF NOT EXISTS photograph_selections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gallery_id INTEGER NOT NULL REFERENCES client_galleries(id) ON DELETE CASCADE,
      photograph_id INTEGER NOT NULL REFERENCES photographs(id) ON DELETE CASCADE,
      comment TEXT NOT NULL DEFAULT '',
      purpose TEXT NOT NULL DEFAULT 'album',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (gallery_id, photograph_id)
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_name TEXT NOT NULL,
      event_label TEXT,
      location TEXT,
      quote TEXT NOT NULL,
      photo_url TEXT,
      is_demo INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'published',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS website_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_label TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(status);
    CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(event_date);
    CREATE INDEX IF NOT EXISTS idx_projects_status ON portfolio_projects(status, sort_order);
    CREATE INDEX IF NOT EXISTS idx_photographs_gallery ON photographs(gallery_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_photographs_hash ON photographs(content_hash);
    CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);
  `);
}

function migrateBrandToKathaq(db: Database): void {
  const brandRow = queryOne<{ value: string }>(db, `SELECT value FROM website_settings WHERE key = 'brand'`);
  if (brandRow && /aurel/i.test(brandRow.value)) {
    const updated = brandRow.value
      .replace(/AUREL Studio/g, 'Kathaq')
      .replace(/"AUREL"/g, '"KATHAQ"');
    db.run(`UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = 'brand'`, [updated]);
  }
  const seoRow = queryOne<{ value: string }>(db, `SELECT value FROM website_settings WHERE key = 'seo'`);
  if (seoRow && /aurel/i.test(seoRow.value)) {
    const updated = seoRow.value.replace(/AUREL Studio/g, 'Kathaq');
    db.run(`UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = 'seo'`, [updated]);
  }
  const aboutRow = queryOne<{ value: string }>(db, `SELECT value FROM website_settings WHERE key = 'about'`);
  if (aboutRow && /aurel/i.test(aboutRow.value)) {
    const updated = aboutRow.value.replace(/AUREL Studio/g, 'Kathaq');
    db.run(`UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = 'about'`, [updated]);
  }
  db.run(`UPDATE portfolio_projects SET seo_title = REPLACE(seo_title, 'AUREL Studio', 'Kathaq'), seo_description = REPLACE(seo_description, 'AUREL Studio', 'Kathaq')`);
  db.run(`UPDATE client_galleries SET watermark_text = REPLACE(REPLACE(watermark_text, 'AUREL STUDIO', 'KATHAQ'), 'AUREL PROOF', 'KATHAQ PROOF')`);
  db.run(`UPDATE quotations SET quote_number = REPLACE(quote_number, 'AUREL-', 'KATHAQ-') WHERE quote_number LIKE 'AUREL-%'`);
}

function seedIfEmpty(db: Database): void {
  const userCount = queryOne<{ c: number }>(db, 'SELECT COUNT(*) AS c FROM users')?.c ?? 0;
  if (userCount > 0) return;

  // 1. Admin & Staff accounts
  const adminPass = hashPassword('aurel2026');
  const editorPass = hashPassword('editor2026');
  db.run(
    `INSERT INTO users (email, name, role, title, password_hash, avatar_url) VALUES (?, ?, ?, ?, ?, ?)`,
    ['admin@aurelstudio.com', 'Clara Moreau', 'admin', 'Founder & Creative Director', adminPass, '/images/studio-photographer.jpg']
  );
  db.run(
    `INSERT INTO users (email, name, role, title, password_hash, avatar_url) VALUES (?, ?, ?, ?, ?, ?)`,
    ['studio@aurelstudio.com', 'Henrik Lind', 'editor', 'Lead Filmmaker & Editor', editorPass, '/images/bts-studio.jpg']
  );

  // 2. Website settings (configurable brand, palette, hero, about, contact, seo)
  const settings: Record<string, unknown> = {
    brand: {
      name: 'Kathaq',
      tagline: 'Photography & Films',
      logo_text: 'KATHAQ',
      logo_url: '',
      colors: {
        ivory: '#F5F2EB',
        charcoal: '#202420',
        olive: '#747D64',
        stone: '#D8D2C8',
        surface: '#FFFFFF',
      },
      hero_headline: 'Life, beautifully remembered.',
      hero_supporting_text:
        'Unscripted weddings, quiet portraits, and timeless cinema crafted for those who cherish natural light and honest emotion.',
      final_cta_headline: "Let's create something worth remembering.",
      final_cta_text:
        'We accept a curated number of commissions each year across Europe, India, and worldwide. Tell us about your celebration.',
    },
    hero_slides: [
      {
        id: 'slide-1',
        image_url: '/images/hero-1.jpg',
        alt: 'Bride and groom walking through sunlit Tuscan olive grove courtyard',
        label: 'Vol. 01 — Val d’Orcia',
        location: 'Tuscany, Italy',
        headline: 'Life, beautifully remembered.',
        supporting_text:
          'Editorial weddings, intimate portraits, and cinematic stories shaped by natural light and quiet honesty.',
      },
      {
        id: 'slide-2',
        image_url: '/images/hero-2.jpg',
        alt: 'Minimalist Mediterranean limestone villa courtyard prepared for an intimate wedding ceremony',
        label: 'Vol. 02 — Villa Alba',
        location: 'Mallorca, Spain',
        headline: 'Life, beautifully remembered.',
        supporting_text:
          'Photographs held with editorial restraint—made to age with the same warmth as the memories inside them.',
      },
      {
        id: 'slide-3',
        image_url: '/images/hero-3.jpg',
        alt: 'Couple embracing softly by coastal limestone cliffs at dusk',
        label: 'Vol. 03 — Amalfi Dusk',
        location: 'Ravello, Italy',
        headline: 'Life, beautifully remembered.',
        supporting_text:
          'Intimate storytelling across coastlines, stone estates, and quiet mornings far from the noise.',
      },
    ],
    about: {
      lead_name: 'Clara Moreau',
      lead_role: 'Founder, Principal Photographer',
      portrait_image: '/images/studio-photographer.jpg',
      bts_image: '/images/bts-studio.jpg',
      philosophy_title: 'Quiet observation over staged perfection.',
      philosophy_body:
        'We believe the most enduring photographs are rarely directed. They surface in the half-second between sentences—the way light falls across linen, a father’s hand steady on a doorframe, laughter that slips out before the vows begin. Working with both digital and medium-format analog sensibilities, we compose imagery meant to live in print decades from now.',
      biography:
        'Founded in 2018 between Florence and Mumbai, Kathaq brings together photographers, colourists, and filmmakers with backgrounds in editorial publishing and architecture. Every commission is approached as a bespoke monograph—limited in volume so every couple, family, and creative brand receives complete presence.',
      approach_steps: [
        {
          step: '01',
          title: 'Listening & Atmosphere',
          body: 'We begin with an unhurried conversation around your venue, light, pacing, and the people who matter most—building a visual rhythm before a camera ever leaves its bag.',
        },
        {
          step: '02',
          title: 'Documentary Presence',
          body: 'On the day itself we move softly and observe. Subtle direction is reserved for quiet portrait pockets, leaving ceremonies and dinners completely uninterrupted.',
        },
        {
          step: '03',
          title: 'Archival Colour Grading',
          body: 'Every frame is hand-toned with natural skin rendition, warm highlights, and delicate film grain—never chasing fleeting filters or heavy presets.',
        },
        {
          step: '04',
          title: 'Private Delivery & Print',
          body: 'Photographs arrive in a private password-protected editorial gallery with selection tools, archival downloads, and optional museum-grade linen albums.',
        },
      ],
      team: [
        {
          name: 'Clara Moreau',
          role: 'Founder & Lead Photographer',
          bio: 'Twelve years photographing weddings, monographs, and architectural interiors across Europe and South Asia.',
          image: '/images/studio-photographer.jpg',
        },
        {
          name: 'Henrik Lind',
          role: 'Director of Cinema',
          bio: 'Crafts poetic Super 8 and digital short films driven by ambient soundscapes and unhurried pacing.',
          image: '/images/film-still.jpg',
        },
        {
          name: 'Nadia Benali',
          role: 'Editorial Producer & Colourist',
          bio: 'Oversees client experience, timeline choreography, exhibition sequencing, and archival print finishing.',
          image: '/images/editorial-portrait.jpg',
        },
      ],
    },
    contact: {
      email: 'studio@aurelstudio.com',
      phone: '+44 20 7946 0821',
      whatsapp: '442079460821',
      address: 'Via Santo Spirito 14, Florence · By Appointment Only',
      hours: 'Tue – Sat · 10:00 – 18:30 CET',
      instagram: 'https://instagram.com',
      vimeo: 'https://vimeo.com',
      pinterest: 'https://pinterest.com',
    },
    seo: {
      site_title: 'Kathaq — Photography & Cinematic Films',
      title_template: '%s · Kathaq',
      default_description:
        'Luxury editorial wedding, portrait, pre-wedding, and commercial photography studio with bespoke private client galleries and cinematic storytelling.',
      og_image: '/images/hero-1.jpg',
    },
  };

  for (const [k, v] of Object.entries(settings)) {
    db.run(`INSERT INTO website_settings (key, value) VALUES (?, ?)`, [k, JSON.stringify(v)]);
  }

  // 3. Services (7 required services)
  const services = [
    {
      slug: 'wedding-photography',
      title: 'Wedding Photography',
      tagline: 'Full-weekend documentary & editorial coverage',
      description:
        'Thoughtfully paced storytelling spanning rehearsal gatherings, quiet preparations, ceremonies, and candlelit dinners. We blend medium-format editorial portraiture with honest documentary moments.',
      cover_image: '/images/hero-1.jpg',
      starting_price: 5800,
      inclusions: [
        'Lead photographer & second editorial photographer',
        'Up to 12 hours of seamless documentary coverage',
        'Hand-graded digital archive (650+ high-resolution frames)',
        'Private password-protected gallery with print selection tools',
        'Curated preview story delivered within 72 hours',
      ],
      faqs: [
        {
          question: 'How far in advance should we reserve our wedding date?',
          answer: 'Most couples commission us 9 to 18 months ahead. We accept only 16 wedding weekends each year to keep every edit deeply personal.',
        },
        {
          question: 'Do you travel internationally for celebrations?',
          answer: 'Yes. Over seventy percent of our commissions involve destination travel across Europe, India, the UK, and North America.',
        },
      ],
      sort_order: 1,
    },
    {
      slug: 'pre-wedding-photography',
      title: 'Pre-Wedding Photography',
      tagline: 'Slow, art-directed stories before the vows',
      description:
        'Unrushed destination or local sessions sculpted around golden light, meaningful architecture, and understated wardrobe guidance—creating timeless prints for save-the-dates and exhibition frames.',
      cover_image: '/images/prewedding-coast.jpg',
      starting_price: 1800,
      inclusions: [
        'Location scouting & seasonal light planning',
        'Half-day or full-day editorial session',
        'Creative styling & neutral wardrobe guidance',
        '120+ retouched high-resolution photographs',
      ],
      faqs: [
        {
          question: 'Can we combine analog film rolls with digital coverage?',
          answer: 'Absolutely. Medium-format 120mm and 35mm film rolls can be added to any pre-wedding session.',
        },
      ],
      sort_order: 2,
    },
    {
      slug: 'engagement-photography',
      title: 'Engagement Photography',
      tagline: 'Intimate celebrations & quiet portraits',
      description:
        'Whether an intimate rooftop proposal, private family luncheon, or relaxed city stroll, we document the beginning of your chapter with warmth and zero forced posing.',
      cover_image: '/images/couple-garden.jpg',
      starting_price: 1400,
      inclusions: [
        '3 to 5 hours of natural-light photography',
        '80–150 individually colour-graded photographs',
        'Private online sharing gallery for family & friends',
      ],
      faqs: [
        {
          question: 'When will our engagement photographs be ready?',
          answer: 'Highlights arrive in 48 hours, with the complete curated gallery delivered within two weeks.',
        },
      ],
      sort_order: 3,
    },
    {
      slug: 'cinematic-filmmaking',
      title: 'Cinematic Filmmaking',
      tagline: 'Tactile moving portraits & ambient soundscapes',
      description:
        'Poetic, story-first wedding and brand films woven from natural audio, spoken vows, subtle Super 8 textures, and unhurried cinematic framing.',
      cover_image: '/images/film-still.jpg',
      starting_price: 4600,
      inclusions: [
        'Director of cinema & dedicated audio capture',
        '60–90 second teaser film delivered within 10 days',
        '7–10 minute signature editorial feature film',
        'Full ceremony & speeches documentary edit',
      ],
      faqs: [
        {
          question: 'How do you approach music licensing?',
          answer: 'Every track is custom-licensed for permanent personal sharing across Vimeo, YouTube, and archival drives.',
        },
      ],
      sort_order: 4,
    },
    {
      slug: 'portrait-photography',
      title: 'Portrait Photography',
      tagline: 'Personal, artist & editorial portraiture',
      description:
        'Sculptural natural-light portraits for founders, writers, artists, and families—photographed in studio or quiet architectural spaces.',
      cover_image: '/images/editorial-portrait.jpg',
      starting_price: 950,
      inclusions: [
        'Pre-session creative direction & moodboard',
        '2–3 hours in studio or on location',
        '35 archival retouched portraits in colour and monochrome',
      ],
      faqs: [
        {
          question: 'Do you assist with makeup and hair stylists?',
          answer: 'Yes, we collaborate with a trusted roster of editorial hair, makeup, and wardrobe stylists.',
        },
      ],
      sort_order: 5,
    },
    {
      slug: 'event-photography',
      title: 'Event Photography',
      tagline: 'Refined coverage for private galas & gatherings',
      description:
        'Discreet, magazine-caliber coverage for milestone dinners, gallery openings, cultural summits, and private evening celebrations.',
      cover_image: '/images/event-gala.jpg',
      starting_price: 2200,
      inclusions: [
        'Atmospheric venue, decor & guest candid documentation',
        'Same-evening press & social preview selection',
        'Full curated high-res gallery within 7 days',
      ],
      faqs: [
        {
          question: 'Can galleries be gated for private guests?',
          answer: 'Yes. Every event gallery supports password protection, watermarks, and custom expiration windows.',
        },
      ],
      sort_order: 6,
    },
    {
      slug: 'commercial-photography',
      title: 'Commercial Photography',
      tagline: 'Brand narratives, hospitality & still life',
      description:
        'Tactile campaigns for boutique hotels, architectural practices, fragrance houses, fashion ateliers, and artisanal makers seeking quiet luxury imagery.',
      cover_image: '/images/commercial-atelier.jpg',
      starting_price: 3400,
      inclusions: [
        'Art direction, shot-list architecture & set styling',
        'Full-day studio or location production',
        'Multi-aspect web, print & campaign licensing',
        'High-precision editorial retouching',
      ],
      faqs: [
        {
          question: 'How is commercial usage licensing structured?',
          answer: 'Every quotation clearly details geographic, digital, print, and duration rights tailored to your launch.',
        },
      ],
      sort_order: 7,
    },
  ];

  for (const s of services) {
    db.run(
      `INSERT INTO services (slug, title, tagline, description, cover_image, starting_price, inclusions, faqs, sort_order, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')`,
      [
        s.slug,
        s.title,
        s.tagline,
        s.description,
        s.cover_image,
        s.starting_price,
        JSON.stringify(s.inclusions),
        JSON.stringify(s.faqs),
        s.sort_order,
      ]
    );
  }

  // 4. Portfolio Projects & Stories
  const projects = [
    {
      slug: 'elena-and-matteo-val-dorcia',
      title: 'Elena & Matteo',
      subtitle: 'An unhurried autumn weekend beneath Tuscan olive groves',
      couple_or_client: 'Elena Rossi & Matteo Conti',
      category: 'Weddings',
      location: 'Val d’Orcia, Tuscany',
      event_date: 'October 2025',
      cover_image: '/images/hero-1.jpg',
      excerpt: 'Three days of limestone courtyards, taper candles, and quiet golden light.',
      story_intro:
        'Elena and Matteo envisioned a celebration free from hurry—where long tables stretched beneath ancient olive trees and every hour followed the arc of the Tuscan sun. Morning rain parted just as guests gathered in the courtyard, leaving the limestone gleaming with soft late-October warmth.',
      editorial_body: [
        {
          heading: 'The Courtyard',
          body: 'Simple timber chairs framed a weathered stone arch draped lightly with wild olive branches. No towering florals—only the architecture, quiet vows, and seventy guests breathing the scent of wet earth and cypress.',
        },
        {
          heading: 'By Candlelight',
          body: 'As blue hour softened the hills, eighty beeswax tapers flickered down linen tables. Champagne poured freely while handwritten letters moved quietly from hand to hand.',
        },
      ],
      is_featured: 1,
      status: 'published',
      seo_title: 'Elena & Matteo — Tuscan Villa Wedding Photography',
      seo_description: 'Editorial wedding story photographed in Val d’Orcia, Tuscany by Kathaq.',
      social_caption: 'Warm limestone, ancient olive groves, and eighty candles flickering at dusk. Elena & Matteo in Val d’Orcia.',
      tags: ['tuscany', 'olive grove', 'destination wedding', 'candlelit dinner', 'editorial'],
      sort_order: 1,
      media: [
        { image_url: '/images/story-arch.png', alt_text: 'Bride and groom standing beneath limestone archway', caption: 'Quiet moments before the ceremony beneath the east arch.', aspect_ratio: 'portrait', layout_variant: 'left' },
        { image_url: '/images/story-dinner.png', alt_text: 'Long linen reception table illuminated by beeswax candles', caption: 'Dusk settles across the garden dinner table.', aspect_ratio: 'wide', layout_variant: 'full' },
        { image_url: '/images/hero-2.jpg', alt_text: 'Minimalist stone courtyard ceremony chairs', caption: 'Morning light across the villa terrace.', aspect_ratio: 'landscape', layout_variant: 'right' },
        { image_url: '/images/film-still.jpg', alt_text: 'Couple dancing beneath warm courtyard twilight', caption: 'First dance as twilight held the courtyard.', aspect_ratio: 'landscape', layout_variant: 'full' },
      ],
    },
    {
      slug: 'amalfi-dusk-sofia-and-liam',
      title: 'Sofia & Liam',
      subtitle: 'Salt air, quiet limestone cliffs, and a coastal pre-wedding study',
      couple_or_client: 'Sofia Lindqvist & Liam Mercer',
      category: 'Pre-wedding',
      location: 'Ravello, Amalfi Coast',
      event_date: 'September 2025',
      cover_image: '/images/hero-3.jpg',
      excerpt: 'Barefoot along coastal paths as the Mediterranean turned pale sage.',
      story_intro:
        'We met Sofia and Liam at sunrise along the stone terraces above Ravello and stayed until the cliffs dissolved into violet dusk. Wearing unbleached linen and tailored charcoal, they let the sea wind guide every frame.',
      editorial_body: [
        {
          heading: 'Between Light & Tide',
          body: 'Overcast skies flattened harsh contrast into soft painterly tones, turning the limestone cliffs into an endless ivory backdrop.',
        },
      ],
      is_featured: 1,
      status: 'published',
      seo_title: 'Sofia & Liam — Amalfi Coast Pre-Wedding Editorial',
      seo_description: 'Coastal pre-wedding photography session in Ravello by Kathaq.',
      social_caption: 'Salt wind, pale sage water, and quiet dusk over Ravello.',
      tags: ['amalfi', 'coast', 'pre-wedding', 'dusk', 'linen'],
      sort_order: 2,
      media: [
        { image_url: '/images/prewedding-coast.png', alt_text: 'Couple walking along dry stone coastal pathway', caption: 'Heading down toward the lower cove at late afternoon.', aspect_ratio: 'portrait', layout_variant: 'left' },
        { image_url: '/images/hero-3.jpg', alt_text: 'Couple embracing beside limestone cliffs at blue hour', caption: 'Calm twilight overlooking the sea.', aspect_ratio: 'wide', layout_variant: 'full' },
      ],
    },
    {
      slug: 'villa-alba-intimate-ceremony',
      title: 'Villa Alba',
      subtitle: 'Architectural stillness for an intimate Mediterranean celebration',
      couple_or_client: 'Camille Laurent & Theo Navarro',
      category: 'Weddings',
      location: 'Deià, Mallorca',
      event_date: 'June 2025',
      cover_image: '/images/hero-2.jpg',
      excerpt: 'Minimalist florals and sculptural midday shadows across pale stone.',
      story_intro:
        'Inspired by the raw stone textures of Mallorca’s Serra de Tramuntana, Camille and Theo kept every detail restrained: linen, ceramic vessels, garden roses, and three days of unhurried conversation.',
      editorial_body: [
        {
          heading: 'Architecture as Decor',
          body: 'When a house holds centuries of sunlit patina, restraint becomes the richest gesture. Every frame honours empty space.',
        },
      ],
      is_featured: 1,
      status: 'published',
      seo_title: 'Villa Alba Mallorca — Intimate Wedding Monograph',
      seo_description: 'Architectural editorial wedding photographed in Deià, Mallorca.',
      social_caption: 'Restraint, limestone, and long Tramuntana shadows.',
      tags: ['mallorca', 'villa', 'minimalist', 'wedding', 'architecture'],
      sort_order: 3,
      media: [
        { image_url: '/images/story-arch.png', alt_text: 'Intimate portrait framed by limestone arch', caption: 'Morning stillness prior to the vows.', aspect_ratio: 'portrait', layout_variant: 'right' },
        { image_url: '/images/story-dinner.png', alt_text: 'Candlelit linen garden table', caption: 'Late dinner beneath centuries-old olive canopies.', aspect_ratio: 'wide', layout_variant: 'full' },
      ],
    },
    {
      slug: 'botanical-mornings-ananya-and-rohan',
      title: 'Ananya & Rohan',
      subtitle: 'Sunlit laughter inside a quiet walled garden',
      couple_or_client: 'Ananya Rao & Rohan Mehta',
      category: 'Couples',
      location: 'Udaipur & Florence',
      event_date: 'April 2025',
      cover_image: '/images/couple-garden.jpg',
      excerpt: 'An intimate morning engagement wander framed by wildflowers and stone.',
      story_intro:
        'Ananya and Rohan asked for photographs that felt like a Sunday morning—easy, warm, and unposed. We wandered through overgrown stone walls as the first warm shafts of spring sunlight cleared the garden canopy.',
      editorial_body: [],
      is_featured: 0,
      status: 'published',
      seo_title: 'Ananya & Rohan — Garden Couple Session',
      seo_description: 'Warm natural-light couple portrait session by Kathaq.',
      social_caption: 'Morning light and effortless laughter inside the walled garden.',
      tags: ['couples', 'engagement', 'garden', 'morning light'],
      sort_order: 4,
      media: [
        { image_url: '/images/couple-garden.jpg', alt_text: 'Couple laughing in sunlit botanical garden', caption: 'Quiet laughter near the weathered stone bench.', aspect_ratio: 'wide', layout_variant: 'full' },
      ],
    },
    {
      slug: 'atelier-lumiere-portrait-study',
      title: 'Atelier Lumière',
      subtitle: 'A quiet study in silk, shadow, and afternoon plaster light',
      couple_or_client: 'Maison Verre',
      category: 'Editorial',
      location: 'Paris, France',
      event_date: 'March 2025',
      cover_image: '/images/editorial-portrait.jpg',
      excerpt: 'Minimalist lookbook portraiture beside tall limestone arches.',
      story_intro:
        'Photographed exclusively with available daylight streaming through four-metre arched windows, this portrait series celebrates drape, poise, and architectural shadow.',
      editorial_body: [],
      is_featured: 0,
      status: 'published',
      seo_title: 'Atelier Lumière — Editorial Portrait Series',
      seo_description: 'Natural light fashion and portrait study in Paris.',
      social_caption: 'Four-metre arches, raw plaster, and late afternoon silk.',
      tags: ['editorial', 'portrait', 'fashion', 'natural light', 'paris'],
      sort_order: 5,
      media: [
        { image_url: '/images/editorial-portrait.jpg', alt_text: 'Editorial portrait beside arched limestone window', caption: 'Study I — Draped ivory silk in raking window light.', aspect_ratio: 'portrait', layout_variant: 'left' },
      ],
    },
    {
      slug: 'orangery-evening-gala',
      title: 'The Orangery Evening',
      subtitle: 'Candlelit private supper & cultural patron gala',
      couple_or_client: 'Fondazione Arte',
      category: 'Events',
      location: 'Lake Como, Italy',
      event_date: 'November 2024',
      cover_image: '/images/event-gala.jpg',
      excerpt: 'Atmospheric evening reportage inside a glass-arched stone orangery.',
      story_intro:
        'Two hundred patrons gathered beneath soaring glass arches for an autumn exhibition supper lit solely by tapers and soft architectural uplighting.',
      editorial_body: [],
      is_featured: 0,
      status: 'published',
      seo_title: 'The Orangery Evening — Event Photography',
      seo_description: 'Refined evening gala documentary photography at Lake Como.',
      social_caption: 'Candlelight and quiet conversation beneath the glass arches.',
      tags: ['events', 'gala', 'evening', 'candlelight'],
      sort_order: 6,
      media: [
        { image_url: '/images/event-gala.jpg', alt_text: 'Evening gala inside stone orangery', caption: 'Champagne hour beneath the historic arches.', aspect_ratio: 'wide', layout_variant: 'full' },
      ],
    },
    {
      slug: 'solis-objects-campaign',
      title: 'Solis Objects',
      subtitle: 'Still-life campaign for handcrafted ceramics and botanical fragrance',
      couple_or_client: 'Solis Home',
      category: 'Commercial',
      location: 'Lisbon, Portugal',
      event_date: 'January 2025',
      cover_image: '/images/commercial-atelier.jpg',
      excerpt: 'Raw linen, travertine stone, and warm directional shadow studies.',
      story_intro:
        'Created for Solis Home’s inaugural seasonal monograph, every composition balances tactile natural materials with crisp afternoon shadow lines.',
      editorial_body: [],
      is_featured: 0,
      status: 'published',
      seo_title: 'Solis Objects — Commercial Still-Life Campaign',
      seo_description: 'Minimalist commercial brand photography by Kathaq.',
      social_caption: 'Travertine, unbleached linen, and amber glass.',
      tags: ['commercial', 'still life', 'ceramics', 'branding'],
      sort_order: 7,
      media: [
        { image_url: '/images/commercial-atelier.jpg', alt_text: 'Minimalist still life with ceramics and olive branch', caption: 'Autumn collection key visual.', aspect_ratio: 'portrait', layout_variant: 'right' },
      ],
    },
    {
      slug: 'quiet-studio-portraits-maya',
      title: 'Maya — Studio Series',
      subtitle: 'Monochrome and warm-toned personal portraits on natural linen',
      couple_or_client: 'Maya Kapoor',
      category: 'Portraits',
      location: 'London, UK',
      event_date: 'February 2025',
      cover_image: '/images/studio-photographer.jpg',
      excerpt: 'Unforced founder portraits created in north-facing daylight.',
      story_intro:
        'An intimate half-day studio sitting focused on honest expression, quiet posture, and warm filmic texture.',
      editorial_body: [],
      is_featured: 0,
      status: 'published',
      seo_title: 'Studio Portrait Series — Kathaq',
      seo_description: 'Natural light artist and founder portraiture.',
      social_caption: 'North window light and medium-format calm.',
      tags: ['portraits', 'studio', 'founder', 'natural light'],
      sort_order: 8,
      media: [
        { image_url: '/images/bts-studio.jpg', alt_text: 'Contact sheets and vintage lenses on oak studio table', caption: 'Reviewing prints and analog contact sheets.', aspect_ratio: 'wide', layout_variant: 'full' },
      ],
    },
  ];

  for (const p of projects) {
    // Normalize .png refs to .jpg matching saved assets
    const coverImg = p.cover_image.replace(/\.png$/, '.jpg');
    db.run(
      `INSERT INTO portfolio_projects (
        slug, title, subtitle, couple_or_client, category, location, event_date,
        cover_image, excerpt, story_intro, editorial_body, is_featured, status,
        seo_title, seo_description, social_caption, tags, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.slug,
        p.title,
        p.subtitle,
        p.couple_or_client,
        p.category,
        p.location,
        p.event_date,
        coverImg,
        p.excerpt,
        p.story_intro,
        JSON.stringify(p.editorial_body),
        p.is_featured,
        p.status,
        p.seo_title,
        p.seo_description,
        p.social_caption,
        JSON.stringify(p.tags),
        p.sort_order,
      ]
    );
    const pid = Number(queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 0);
    p.media.forEach((m, idx) => {
      db.run(
        `INSERT INTO project_media (project_id, image_url, alt_text, caption, aspect_ratio, layout_variant, ai_tags, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [pid, m.image_url.replace(/\.png$/, '.jpg'), m.alt_text, m.caption, m.aspect_ratio, m.layout_variant, JSON.stringify(p.tags.slice(0, 4)), idx + 1]
      );
    });
  }

  // 5. Films
  const films = [
    {
      slug: 'twilight-in-val-dorcia',
      title: 'Twilight in Val d’Orcia',
      subtitle: 'Elena & Matteo — Signature Wedding Film',
      category: 'Wedding Film',
      location: 'Tuscany, Italy',
      event_date: 'October 2025',
      duration: '08:42',
      provider: 'vimeo',
      video_url: 'https://vimeo.com/76979871',
      thumbnail_url: '/images/film-still.jpg',
      description:
        'Spoken vows over drifting cypress shadows, clinking glasses across linen tables, and Super 8 fragments from a slow autumn weekend in southern Tuscany.',
      is_featured: 1,
      sort_order: 1,
    },
    {
      slug: 'letters-from-ravello',
      title: 'Letters from Ravello',
      subtitle: 'Sofia & Liam — Coastal Pre-Wedding Short',
      category: 'Love Story',
      location: 'Amalfi Coast, Italy',
      event_date: 'September 2025',
      duration: '03:18',
      provider: 'youtube',
      video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      thumbnail_url: '/images/hero-3.jpg',
      description:
        'An intimate Super 8 and cinema-lens portrait recorded along wind-swept limestone cliffs at blue hour.',
      is_featured: 0,
      sort_order: 2,
    },
    {
      slug: 'the-quiet-courtyard',
      title: 'The Quiet Courtyard',
      subtitle: 'Villa Alba — Architectural Wedding Teaser',
      category: 'Teaser',
      location: 'Mallorca, Spain',
      event_date: 'June 2025',
      duration: '02:05',
      provider: 'vimeo',
      video_url: 'https://vimeo.com/1084537',
      thumbnail_url: '/images/hero-2.jpg',
      description:
        'A visual poem exploring warm limestone silence, candlelit laughter, and the gentle choreography of an intimate island celebration.',
      is_featured: 0,
      sort_order: 3,
    },
  ];
  for (const f of films) {
    db.run(
      `INSERT INTO films (slug, title, subtitle, category, location, event_date, duration, provider, video_url, thumbnail_url, description, is_featured, status, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`,
      [f.slug, f.title, f.subtitle, f.category, f.location, f.event_date, f.duration, f.provider, f.video_url, f.thumbnail_url, f.description, f.is_featured, f.sort_order]
    );
  }

  // 6. Testimonials (explicitly flagged as demonstration content)
  const testimonials = [
    {
      client_name: 'Elena & Matteo Conti',
      event_label: 'Destination Wedding',
      location: 'Val d’Orcia, Tuscany',
      quote:
        'Clara and her team moved through our entire weekend like old friends. Seeing our private gallery for the first time felt like returning directly to the light, voices, and calm of that evening.',
      photo_url: '/images/story-arch.jpg',
      is_demo: 1,
      sort_order: 1,
    },
    {
      client_name: 'Camille Laurent',
      event_label: 'Intimate Villa Wedding',
      location: 'Deià, Mallorca',
      quote:
        'Not a single forced moment. Every frame holds the exact softness and restraint we hoped for—photographs that belong framed in linen walls rather than buried on a phone.',
      photo_url: '/images/hero-2.jpg',
      is_demo: 1,
      sort_order: 2,
    },
    {
      client_name: 'Ananya Rao',
      event_label: 'Pre-Wedding & Engagement',
      location: 'Udaipur, India',
      quote:
        'The gallery delivery experience was effortless. Our parents could browse, favourite, and select album prints in minutes—and the final film still leaves our whole family speechless.',
      photo_url: '/images/couple-garden.jpg',
      is_demo: 1,
      sort_order: 3,
    },
  ];
  for (const t of testimonials) {
    db.run(
      `INSERT INTO testimonials (client_name, event_label, location, quote, photo_url, is_demo, status, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, 'published', ?)`,
      [t.client_name, t.event_label, t.location, t.quote, t.photo_url, t.is_demo, t.sort_order]
    );
  }

  // 7. Sample Clients, Enquiries, Bookings, Quotations (for immediate live CRM demonstration)
  db.run(
    `INSERT INTO clients (full_name, partner_name, email, phone, location, source, internal_notes)
     VALUES ('Elena Rossi', 'Matteo Conti', 'elena.rossi@example.com', '+39 340 555 0142', 'Milan, Italy', 'referral', 'Prefers fine-art matte linen album, 80 spreads.')`
  );
  const c1 = Number(queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 1);
  db.run(
    `INSERT INTO clients (full_name, partner_name, email, phone, location, source, internal_notes)
     VALUES ('Priya Sharma', 'Dev Malhotra', 'priya.sharma@example.com', '+91 98201 55509', 'Mumbai, India', 'instagram', 'Interested in 3-day Udaipur wedding + Super 8 film.')`
  );
  const c2 = Number(queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 2);
  db.run(
    `INSERT INTO clients (full_name, partner_name, email, phone, location, source, internal_notes)
     VALUES ('Amelia Brooks', 'Oliver Hayes', 'amelia.brooks@example.com', '+44 7700 900412', 'London, UK', 'website', 'Cotswolds manor wedding; loves natural overcast editing.')`
  );
  const c3 = Number(queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 3);

  const enquiries = [
    [c2, 'Priya Sharma & Dev Malhotra', 'priya.sharma@example.com', '+91 98201 55509', 'Wedding Photography', '2027-02-14', 'Udaipur, India', JSON.stringify(['Wedding Photography', 'Cinematic Filmmaking']), '$10,000 – $15,000', 'Three-day lakeside celebration with intimate welcome dinner and twilight ceremony.', 'new', '2026-12-28', 'Send Udaipur portfolio deck before call.'],
    [c3, 'Amelia Brooks & Oliver Hayes', 'amelia.brooks@example.com', '+44 7700 900412', 'Wedding Photography', '2027-06-19', 'Cotswolds, UK', JSON.stringify(['Wedding Photography', 'Pre-wedding Photography']), '$6,000 – $9,000', 'Looking for understated documentary photography for 90 guests.', 'contacted', '2026-12-29', 'Intro call booked for Tuesday afternoon.'],
    [null, 'Maison Solis', 'brand@maisonsolis.example', '+351 21 555 0190', 'Commercial Photography', '2027-01-22', 'Lisbon, Portugal', JSON.stringify(['Commercial Photography']), '$4,000 – $6,500', 'Spring ceramic and fragrance campaign shoot across two daylight days.', 'quotation_sent', '2026-12-27', 'Sent Q-2026-014 with licensing addendum.'],
    [c1, 'Elena Rossi & Matteo Conti', 'elena.rossi@example.com', '+39 340 555 0142', 'Wedding Photography', '2026-10-12', 'Val d’Orcia, Tuscany', JSON.stringify(['Wedding Photography', 'Cinematic Filmmaking']), '$12,000+', 'Full autumn estate weekend. Print album selection complete.', 'delivered', null, 'Gallery live and final print proofs approved.'],
    [null, 'Nora & Jonas Berg', 'nora.berg@example.com', '+46 70 555 0123', 'Pre-wedding Photography', '2027-04-08', 'Florence, Italy', JSON.stringify(['Pre-wedding Photography']), '$2,000 – $3,500', 'Editorial morning walk across Oltrarno stone streets.', 'confirmed', '2027-03-15', 'Deposit received; scouting golden hour courtyard spots.'],
    [null, 'Julian Vance', 'julian@vanceatelier.example', '+44 20 7946 0309', 'Event Photography', '2027-01-11', 'London, UK', JSON.stringify(['Event Photography']), '$2,500 – $4,000', 'Evening gallery opening and private collector dinner.', 'in_progress', '2027-01-14', 'Shot list finalized; culling previews overnight.'],
  ];

  for (const e of enquiries) {
    db.run(
      `INSERT INTO enquiries (client_id, name, email, phone, event_type, event_date, location, required_services, estimated_budget, message, status, follow_up_date, internal_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      e
    );
  }

  // Bookings
  const bookings = [
    [c1, null, 'Elena & Matteo — Final Album Delivery', 'delivery', 'Wedding Photography', '2026-12-28', null, 'Milan / Courier', 'confirmed', 'Linen box embossed with custom monogram.'],
    [c2, null, 'Priya & Dev — Discovery Video Call', 'follow_up', 'Wedding Photography', '2026-12-30', null, 'Online / Video', 'tentative', 'Walk through Udaipur lighting schedule.'],
    [null, null, 'Julian Vance — Collector Gala', 'event', 'Event Photography', '2027-01-11', null, 'Mayfair, London', 'confirmed', 'Evening candlelit coverage 18:30–23:30.'],
    [null, null, 'Maison Solis — Campaign Edit Deadline', 'editing', 'Commercial Photography', '2027-01-29', null, 'Florence Studio', 'in_progress', 'Deliver 45 retouched hero stills in TIFF + WebP.'],
    [null, null, 'Nora & Jonas — Florence Morning Session', 'event', 'Pre-wedding Photography', '2027-04-08', null, 'Oltrarno, Florence', 'confirmed', 'Meet at sunrise; 3 hours + 2 rolls Portra 400.'],
    [c3, null, 'Amelia & Oliver — Cotswolds Wedding', 'event', 'Wedding Photography', '2027-06-19', '2027-06-20', 'Cotswolds, UK', 'confirmed', 'Welcome supper Friday + full wedding Saturday.'],
  ];
  for (const b of bookings) {
    db.run(
      `INSERT INTO bookings (client_id, enquiry_id, title, category, event_type, event_date, end_date, location, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      b
    );
  }

  // Sample Quotations
  const sampleItems = [
    { id: 'i1', title: 'Full-Weekend Wedding Photography', description: 'Two editorial photographers, welcome dinner + 12h wedding day', quantity: 1, unitPrice: 6800 },
    { id: 'i2', title: 'Signature Cinematic Feature Film', description: '8-minute graded film + teaser + ceremony audio', quantity: 1, unitPrice: 4600 },
    { id: 'i3', title: 'Archival Linen Heirloom Album', description: '12x12 museum cotton rag, 80 hand-sequenced pages', quantity: 1, unitPrice: 950 },
  ];
  const sub = 12350;
  db.run(
    `INSERT INTO quotations (quote_number, client_id, client_name, client_email, event_type, event_date, currency, items, subtotal, discount_type, discount_value, tax_percent, total, valid_until, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'KATHAQ-2026-014',
      c2,
      'Priya Sharma & Dev Malhotra',
      'priya.sharma@example.com',
      'Wedding Photography & Cinema',
      '2027-02-14',
      'USD',
      JSON.stringify(sampleItems),
      sub,
      'fixed',
      500,
      0,
      11850,
      '2027-01-15',
      'Travel and accommodation within Udaipur quoted separately upon itinerary confirmation. 30% retainer reserves your weekend.',
      'sent',
    ]
  );

  // 8. Private Client Gallery Demo (password: aurel)
  const galleryPassHash = hashPassword('aurel');
  db.run(
    `INSERT INTO client_galleries (
      slug, client_id, title, couple_or_client, event_name, event_date, location,
      cover_fallback_url, password_hash, allow_downloads, allow_album_downloads,
      watermark_enabled, watermark_text, expires_at, selection_limit, status, view_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 0, 'KATHAQ', '2027-12-31', 6, 'active', 24)`,
    [
      'elena-and-matteo-2026',
      c1,
      'Elena & Matteo',
      'Elena Rossi & Matteo Conti',
      'Tuscan Estate Wedding',
      '2026-10-12',
      'Val d’Orcia, Tuscany',
      '/images/hero-1.jpg',
      galleryPassHash,
    ]
  );
  const g1 = Number(queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 1);

  db.run(`INSERT INTO albums (gallery_id, name, description, sort_order) VALUES (?, ?, ?, ?)`, [
    g1,
    'The Ceremony',
    'Quiet preparations, limestone arches, and afternoon vows.',
    1,
  ]);
  const a1 = Number(queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 1);

  db.run(`INSERT INTO albums (gallery_id, name, description, sort_order) VALUES (?, ?, ?, ?)`, [
    g1,
    'Portraits & Light',
    'Golden-hour wanderings beneath the olive groves.',
    2,
  ]);
  const a2 = Number(queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 2);

  db.run(`INSERT INTO albums (gallery_id, name, description, sort_order) VALUES (?, ?, ?, ?)`, [
    g1,
    'Evening Dinner',
    'Beeswax tapers, speeches, and twilight dancing.',
    3,
  ]);
  const a3 = Number(queryOne<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 3);

  // Store private gallery seed files references pointing to seed vault (copied after images finish)
  const seedPhotos = [
    { album: a1, file: 'hero-2.jpg', aspect: 'landscape', caption: 'Limestone courtyard before guests arrived.', tags: ['ceremony', 'courtyard', 'chairs', 'olive'], cat: 'Ceremony' },
    { album: a1, file: 'story-arch.jpg', aspect: 'portrait', caption: 'Quiet pause beneath the morning archway.', tags: ['portrait', 'arch', 'bride', 'groom'], cat: 'Portraits' },
    { album: a2, file: 'hero-1.jpg', aspect: 'landscape', caption: 'Walking the olive lane at golden hour.', tags: ['couple', 'golden hour', 'olive grove', 'linen'], cat: 'Portraits' },
    { album: a2, file: 'prewedding-coast.jpg', aspect: 'portrait', caption: 'Sunlit pathway above the valley.', tags: ['walk', 'pathway', 'natural light'], cat: 'Couples' },
    { album: a2, file: 'couple-garden.jpg', aspect: 'landscape', caption: 'Shared laughter inside the walled garden.', tags: ['candid', 'garden', 'laughter'], cat: 'Couples' },
    { album: a3, file: 'story-dinner.jpg', aspect: 'landscape', caption: 'Long linen table set for dusk.', tags: ['dinner', 'candles', 'reception', 'linen'], cat: 'Reception' },
    { album: a3, file: 'film-still.jpg', aspect: 'landscape', caption: 'First dance under courtyard twilight.', tags: ['dance', 'twilight', 'romance'], cat: 'Reception' },
    { album: a3, file: 'event-gala.jpg', aspect: 'landscape', caption: 'Champagne hour beneath the stone arches.', tags: ['evening', 'toast', 'guests'], cat: 'Reception' },
  ];

  seedPhotos.forEach((sp, idx) => {
    const privatePath = path.join(getPrivateStorageDir(), 'galleries', `g-${g1}`, sp.file);
    let size = 450000;
    let hash = sha256Hex(Buffer.from(`seed-${sp.file}`));
    if (fs.existsSync(privatePath)) {
      const buf = fs.readFileSync(privatePath);
      size = buf.length;
      hash = sha256Hex(buf);
    }
    db.run(
      `INSERT INTO photographs (gallery_id, album_id, filename, storage_path, mime_type, size_bytes, aspect_ratio, content_hash, caption, ai_tags, ai_category, sort_order)
       VALUES (?, ?, ?, ?, 'image/jpeg', ?, ?, ?, ?, ?, ?, ?)`,
      [g1, sp.album, sp.file, `galleries/g-${g1}/${sp.file}`, size, sp.aspect, hash, sp.caption, JSON.stringify(sp.tags), sp.cat, idx + 1]
    );
  });

  // Pre-seed two favourites & one selection note
  const firstTwo = queryAll<{ id: number }>(db, 'SELECT id FROM photographs WHERE gallery_id = ? ORDER BY sort_order LIMIT 3', [g1]);
  if (firstTwo[0]) {
    db.run(`INSERT INTO favourites (gallery_id, photograph_id) VALUES (?, ?)`, [g1, firstTwo[0].id]);
  }
  if (firstTwo[2]) {
    db.run(`INSERT INTO favourites (gallery_id, photograph_id) VALUES (?, ?)`, [g1, firstTwo[2].id]);
    db.run(
      `INSERT INTO photograph_selections (gallery_id, photograph_id, comment, purpose) VALUES (?, ?, ?, 'print')`,
      [g1, firstTwo[2].id, 'Would love this as our large framed linen print in the hallway.']
    );
  }

  // Second gallery (no password, open demo)
  db.run(
    `INSERT INTO client_galleries (
      slug, client_id, title, couple_or_client, event_name, event_date, location,
      cover_fallback_url, password_hash, allow_downloads, allow_album_downloads,
      watermark_enabled, watermark_text, expires_at, status, view_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, 1, 1, 'KATHAQ PROOF', '2027-08-30', 'active', 9)`,
    [
      'sofia-and-liam-preview',
      null,
      'Sofia & Liam',
      'Sofia Lindqvist & Liam Mercer',
      'Amalfi Coast Pre-Wedding',
      '2026-09-18',
      'Ravello, Italy',
      '/images/hero-3.jpg',
    ]
  );

  // Initial Audit log entries
  db.run(
    `INSERT INTO activity_logs (actor_user_id, actor_label, action, entity_type, entity_id, metadata)
     VALUES (1, 'Clara Moreau', 'gallery.published', 'client_gallery', ?, ?)`,
    [String(g1), JSON.stringify({ title: 'Elena & Matteo', protected: true })]
  );
  db.run(
    `INSERT INTO activity_logs (actor_user_id, actor_label, action, entity_type, entity_id, metadata)
     VALUES (1, 'Clara Moreau', 'quotation.sent', 'quotation', 'KATHAQ-2026-014', ?)`,
    [JSON.stringify({ client: 'Priya Sharma & Dev Malhotra', total: 11850 })]
  );
  db.run(
    `INSERT INTO activity_logs (actor_user_id, actor_label, action, entity_type, entity_id, metadata)
     VALUES (NULL, 'Website Enquiry', 'enquiry.created', 'enquiry', '1', ?)`,
    [JSON.stringify({ name: 'Priya Sharma & Dev Malhotra', event: 'Wedding Photography' })]
  );
}
