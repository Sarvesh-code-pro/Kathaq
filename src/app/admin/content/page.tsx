'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Edit3, ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
import { MediaField } from '@/components/admin/MediaField';
import { ProjectEditorModal } from '@/components/admin/cms/ProjectEditorModal';
import { FilmEditorPanel } from '@/components/admin/cms/FilmEditorPanel';
import { ServiceEditorPanel } from '@/components/admin/cms/ServiceEditorPanel';
import { AboutEditorPanel } from '@/components/admin/cms/AboutEditorPanel';
import { TestimonialEditorPanel } from '@/components/admin/cms/TestimonialEditorPanel';
import type {
  FilmRecord,
  PortfolioProjectRecord,
  ServiceRecord,
  TestimonialRecord,
  WebsiteSettingsBundle,
} from '@/lib/types';

type EditorTab =
  | 'brand'
  | 'home'
  | 'projects'
  | 'films'
  | 'services'
  | 'about'
  | 'testimonials'
  | 'contact';

const TABS: { key: EditorTab; label: string }[] = [
  { key: 'brand', label: 'Brand & Theme' },
  { key: 'home', label: 'Homepage & Hero' },
  { key: 'projects', label: 'Portfolio & Stories' },
  { key: 'films', label: 'Films & Video' },
  { key: 'services', label: 'Services' },
  { key: 'about', label: 'About Page' },
  { key: 'testimonials', label: 'Testimonials' },
  { key: 'contact', label: 'Contact & SEO' },
];

export default function AdminContentPage() {
  const [tab, setTab] = useState<EditorTab>('home');
  const [settings, setSettings] = useState<WebsiteSettingsBundle | null>(null);
  const [projects, setProjects] = useState<PortfolioProjectRecord[]>([]);
  const [films, setFilms] = useState<FilmRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRecord[]>([]);
  const [editingProjectId, setEditingProjectId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectCategory, setNewProjectCategory] = useState('Weddings');

  async function loadAll() {
    const [sRes, pRes, fRes, srvRes, tRes] = await Promise.all([
      fetch('/api/admin/settings'),
      fetch('/api/admin/projects'),
      fetch('/api/admin/content?type=films'),
      fetch('/api/admin/content?type=services'),
      fetch('/api/admin/content?type=testimonials'),
    ]);
    if (sRes.ok) setSettings((await sRes.json()).settings);
    if (pRes.ok) setProjects((await pRes.json()).projects || []);
    if (fRes.ok) setFilms((await fRes.json()).items || []);
    if (srvRes.ok) setServices((await srvRes.json()).items || []);
    if (tRes.ok) setTestimonials((await tRes.json()).items || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2800);
  }

  async function saveSetting(key: keyof WebsiteSettingsBundle, value: unknown) {
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value }),
    });
    if (res.ok) flash(`Saved ${key.replace('_', ' ')} — live site updated.`);
  }

  async function toggleProjectStatus(p: PortfolioProjectRecord) {
    const next = p.status === 'published' ? 'draft' : 'published';
    await fetch('/api/admin/projects', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id, status: next }),
    });
    loadAll();
    flash(`Story marked as ${next}.`);
  }

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjectTitle.trim()) return;
    const res = await fetch('/api/admin/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: newProjectTitle,
        category: newProjectCategory,
        cover_image: '/images/hero-2.jpg',
        location: 'TBD',
        event_date: '2026',
        excerpt: 'Editorial story draft.',
        story_intro: 'Write your story introduction here.',
        status: 'draft',
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setNewProjectTitle('');
      await loadAll();
      setEditingProjectId(data.id);
      flash('New story created — edit details now.');
    }
  }

  function moveHeroSlide(idx: number, delta: -1 | 1) {
    if (!settings) return;
    const target = idx + delta;
    if (target < 0 || target >= settings.hero_slides.length) return;
    const copy = [...settings.hero_slides];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setSettings({ ...settings, hero_slides: copy });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Complete Site Editor</p>
          <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">Content & Media Editor</h1>
          <p className="mt-1 text-xs text-muted">
            Edit every text, photograph, video, service, hero slide, team member, and brand colour across every page.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {notice && (
            <span className="bg-olive px-4 py-2 text-[11px] uppercase tracking-wider text-ivory">
              {notice}
            </span>
          )}
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 border border-stone bg-surface px-4 py-2 text-[10px] uppercase tracking-[0.18em] hover:border-charcoal"
          >
            View Live Site <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Editor Navigation Tabs */}
      <div className="flex flex-wrap gap-x-6 gap-y-2 border-b border-stone text-[11px] uppercase tracking-[0.18em]">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`pb-3 transition-colors ${
              tab === t.key ? 'border-b-2 border-charcoal text-charcoal' : 'text-muted hover:text-charcoal'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* BRAND & THEME */}
      {tab === 'brand' && settings && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="space-y-4 border border-stone bg-surface p-6">
            <h2 className="font-serif text-2xl font-light">Studio Identity & Logo</h2>
            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] text-olive">Website / Studio Name</label>
              <input value={settings.brand.name} onChange={(e) => setSettings({ ...settings, brand: { ...settings.brand, name: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] text-olive">Tagline</label>
              <input value={settings.brand.tagline} onChange={(e) => setSettings({ ...settings, brand: { ...settings.brand, tagline: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] text-olive">Logo Wordmark Text</label>
              <input value={settings.brand.logo_text} onChange={(e) => setSettings({ ...settings, brand: { ...settings.brand, logo_text: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-sm" />
            </div>
            <MediaField
              label="Optional Logo Image (overrides wordmark)"
              value={settings.brand.logo_url || ''}
              onChange={(url) => setSettings({ ...settings, brand: { ...settings.brand, logo_url: url } })}
            />
            <button type="button" onClick={() => saveSetting('brand', settings.brand)} className="inline-flex items-center gap-2 bg-charcoal px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> Save Identity
            </button>
          </div>

          <div className="space-y-4 border border-stone bg-surface p-6">
            <h2 className="font-serif text-2xl font-light">Brand Colour Palette</h2>
            <p className="text-xs text-muted">Changes propagate immediately across every page via CSS custom properties.</p>
            <div className="grid grid-cols-2 gap-4">
              {Object.entries(settings.brand.colors).map(([k, val]) => (
                <label key={k} className="flex items-center justify-between border border-stone p-3 text-xs capitalize">
                  <span>{k}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-muted">{val}</span>
                    <input
                      type="color"
                      value={val}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          brand: { ...settings.brand, colors: { ...settings.brand.colors, [k]: e.target.value } },
                        })
                      }
                      className="h-6 w-8 cursor-pointer border-0 bg-transparent"
                    />
                  </div>
                </label>
              ))}
            </div>
            <button type="button" onClick={() => saveSetting('brand', settings.brand)} className="inline-flex items-center gap-2 bg-charcoal px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> Publish Palette
            </button>
          </div>
        </div>
      )}

      {/* HOMEPAGE & HERO SLIDES */}
      {tab === 'home' && settings && (
        <div className="space-y-8">
          <div className="space-y-4 border border-stone bg-surface p-6">
            <h2 className="font-serif text-2xl font-light">Homepage Headlines & Call to Action</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Default Hero Headline</label>
                <input value={settings.brand.hero_headline} onChange={(e) => setSettings({ ...settings, brand: { ...settings.brand, hero_headline: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Final CTA Headline</label>
                <input value={settings.brand.final_cta_headline} onChange={(e) => setSettings({ ...settings, brand: { ...settings.brand, final_cta_headline: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Default Hero Supporting Text</label>
                <textarea rows={2} value={settings.brand.hero_supporting_text} onChange={(e) => setSettings({ ...settings, brand: { ...settings.brand, hero_supporting_text: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory p-2 text-xs" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Final CTA Description</label>
                <textarea rows={2} value={settings.brand.final_cta_text} onChange={(e) => setSettings({ ...settings, brand: { ...settings.brand, final_cta_text: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory p-2 text-xs" />
              </div>
            </div>
            <button type="button" onClick={() => saveSetting('brand', settings.brand)} className="inline-flex items-center gap-2 bg-charcoal px-6 py-2.5 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> Save Homepage Copy
            </button>
          </div>

          <div className="space-y-5 border border-stone bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-light">Rotating Hero Slides ({settings.hero_slides.length})</h2>
                <p className="text-xs text-muted">Upload, replace, reorder, or customize every slide photograph and headline.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    hero_slides: [
                      ...settings.hero_slides,
                      {
                        id: `slide-${Date.now()}`,
                        image_url: '/images/hero-1.jpg',
                        alt: '',
                        label: 'New Slide',
                        location: '',
                        headline: settings.brand.hero_headline,
                        supporting_text: settings.brand.hero_supporting_text,
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1.5 border border-stone bg-ivory px-4 py-2 text-[10px] uppercase tracking-wider hover:border-charcoal"
              >
                <Plus className="h-3.5 w-3.5" /> Add Slide
              </button>
            </div>

            <div className="space-y-4">
              {settings.hero_slides.map((slide, idx) => (
                <div key={slide.id || idx} className="space-y-3 border border-stone bg-ivory/60 p-4">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-olive">
                    <span>Slide {idx + 1}</span>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => moveHeroSlide(idx, -1)} disabled={idx === 0} className="disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => moveHeroSlide(idx, 1)} disabled={idx === settings.hero_slides.length - 1} className="disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings({
                            ...settings,
                            hero_slides: settings.hero_slides.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <MediaField
                    label="Slide Photograph"
                    value={slide.image_url}
                    onChange={(url) => {
                      const copy = [...settings.hero_slides];
                      copy[idx].image_url = url;
                      setSettings({ ...settings, hero_slides: copy });
                    }}
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input placeholder="Headline" value={slide.headline} onChange={(e) => { const c = [...settings.hero_slides]; c[idx].headline = e.target.value; setSettings({ ...settings, hero_slides: c }); }} className="border border-stone bg-surface px-3 py-2 text-xs" />
                    <input placeholder="Location" value={slide.location} onChange={(e) => { const c = [...settings.hero_slides]; c[idx].location = e.target.value; setSettings({ ...settings, hero_slides: c }); }} className="border border-stone bg-surface px-3 py-2 text-xs" />
                    <input placeholder="Label (e.g. Vol. 01)" value={slide.label} onChange={(e) => { const c = [...settings.hero_slides]; c[idx].label = e.target.value; setSettings({ ...settings, hero_slides: c }); }} className="border border-stone bg-surface px-3 py-2 text-xs" />
                    <input placeholder="Image Alt Text (SEO)" value={slide.alt} onChange={(e) => { const c = [...settings.hero_slides]; c[idx].alt = e.target.value; setSettings({ ...settings, hero_slides: c }); }} className="border border-stone bg-surface px-3 py-2 text-xs" />
                  </div>
                  <textarea rows={2} placeholder="Supporting sentence" value={slide.supporting_text} onChange={(e) => { const c = [...settings.hero_slides]; c[idx].supporting_text = e.target.value; setSettings({ ...settings, hero_slides: c }); }} className="w-full border border-stone bg-surface p-2 text-xs" />
                </div>
              ))}
            </div>

            <button type="button" onClick={() => saveSetting('hero_slides', settings.hero_slides)} className="inline-flex items-center gap-2 bg-charcoal px-7 py-2.5 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> Save All Hero Slides
            </button>
          </div>
        </div>
      )}

      {/* PORTFOLIO & STORIES */}
      {tab === 'projects' && (
        <div className="space-y-6">
          <form onSubmit={createProject} className="flex flex-wrap gap-3 border border-stone bg-surface p-4">
            <input value={newProjectTitle} onChange={(e) => setNewProjectTitle(e.target.value)} placeholder="New story title..." className="flex-1 border border-stone bg-ivory px-3 py-2 text-xs" />
            <select value={newProjectCategory} onChange={(e) => setNewProjectCategory(e.target.value)} className="border border-stone bg-ivory px-3 py-2 text-xs">
              {['Weddings', 'Couples', 'Pre-wedding', 'Portraits', 'Events', 'Editorial', 'Commercial'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button type="submit" className="inline-flex items-center gap-1.5 bg-charcoal px-5 py-2 text-[10px] uppercase tracking-widest text-ivory">
              <Plus className="h-3.5 w-3.5" /> Create Story
            </button>
          </form>

          <div className="divide-y divide-stone border border-stone bg-surface">
            {projects.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.cover_image} alt={p.title} className="h-14 w-20 object-cover" />
                  <div>
                    <p className="font-serif text-xl">{p.title}</p>
                    <p className="text-[11px] text-muted">{p.category} · {p.location} {p.is_featured ? '· ★ Featured' : ''}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.14em]">
                  <button type="button" onClick={() => setEditingProjectId(p.id)} className="inline-flex items-center gap-1 bg-charcoal px-3 py-1.5 text-ivory hover:bg-olive">
                    <Edit3 className="h-3 w-3" /> Edit Story & Photos
                  </button>
                  <button type="button" onClick={() => toggleProjectStatus(p)} className={`px-3 py-1.5 ${p.status === 'published' ? 'bg-olive text-ivory' : 'border border-stone text-muted'}`}>
                    {p.status}
                  </button>
                  <Link href={`/stories/${p.slug}${p.status === 'draft' ? '?preview=1' : ''}`} target="_blank" className="inline-flex items-center gap-1 border border-stone px-3 py-1.5 hover:border-charcoal">
                    Preview <ExternalLink className="h-3 w-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/projects?id=${p.id}`, { method: 'DELETE' });
                      loadAll();
                      flash('Story deleted.');
                    }}
                    className="p-1.5 text-red-700"
                    title="Delete story"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FILMS & VIDEO */}
      {tab === 'films' && <FilmEditorPanel films={films} onReload={loadAll} onFlash={flash} />}

      {/* SERVICES */}
      {tab === 'services' && <ServiceEditorPanel services={services} onReload={loadAll} onFlash={flash} />}

      {/* ABOUT PAGE */}
      {tab === 'about' && settings && (
        <AboutEditorPanel
          about={settings.about}
          onChange={(about) => setSettings({ ...settings, about })}
          onSave={() => saveSetting('about', settings.about)}
        />
      )}

      {/* TESTIMONIALS */}
      {tab === 'testimonials' && (
        <TestimonialEditorPanel testimonials={testimonials} onReload={loadAll} onFlash={flash} />
      )}

      {/* CONTACT & SEO */}
      {tab === 'contact' && settings && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="space-y-4 border border-stone bg-surface p-6">
            <h2 className="font-serif text-2xl font-light">Contact & Social Links</h2>
            {(['email', 'phone', 'whatsapp', 'address', 'hours', 'instagram', 'vimeo', 'pinterest'] as const).map((k) => (
              <div key={k}>
                <label className="text-[10px] uppercase tracking-[0.2em] text-olive">{k}</label>
                <input value={settings.contact[k] || ''} onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, [k]: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs" />
              </div>
            ))}
            <button type="button" onClick={() => saveSetting('contact', settings.contact)} className="inline-flex items-center gap-2 bg-charcoal px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> Save Contact Details
            </button>
          </div>
          <div className="space-y-4 border border-stone bg-surface p-6">
            <h2 className="font-serif text-2xl font-light">Global SEO & Share Preview</h2>
            {(['site_title', 'title_template', 'default_description'] as const).map((k) => (
              <div key={k}>
                <label className="text-[10px] uppercase tracking-[0.2em] text-olive">{k.replace('_', ' ')}</label>
                <input value={settings.seo[k] || ''} onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, [k]: e.target.value } })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs" />
              </div>
            ))}
            <MediaField
              label="Open Graph Social Share Image"
              value={settings.seo.og_image || ''}
              onChange={(url) => setSettings({ ...settings, seo: { ...settings.seo, og_image: url } })}
            />
            <button type="button" onClick={() => saveSetting('seo', settings.seo)} className="inline-flex items-center gap-2 bg-charcoal px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> Save SEO Settings
            </button>
          </div>
        </div>
      )}

      {editingProjectId !== null && (
        <ProjectEditorModal
          projectId={editingProjectId}
          onClose={() => setEditingProjectId(null)}
          onSaved={() => {
            setEditingProjectId(null);
            loadAll();
            flash('Story & photographs saved — live site updated.');
          }}
        />
      )}
    </div>
  );
}
