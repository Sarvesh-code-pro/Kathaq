'use client';

import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { MediaField } from '../MediaField';
import type { EditorialSection, PortfolioProjectRecord, ProjectMediaRecord } from '@/lib/types';

interface ProjectEditorModalProps {
  projectId: number;
  onClose: () => void;
  onSaved: () => void;
}

const CATEGORIES = ['Weddings', 'Couples', 'Pre-wedding', 'Portraits', 'Events', 'Editorial', 'Commercial'];

export function ProjectEditorModal({ projectId, onClose, onSaved }: ProjectEditorModalProps) {
  const [project, setProject] = useState<PortfolioProjectRecord | null>(null);
  const [media, setMedia] = useState<ProjectMediaRecord[]>([]);
  const [sections, setSections] = useState<EditorialSection[]>([]);
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/admin/projects?id=${projectId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.project) {
          setProject(d.project);
          setMedia(d.project.media || []);
          setSections(d.project.editorial_body || []);
          setTagsText((d.project.tags || []).join(', '));
        }
      });
  }, [projectId]);

  function moveMedia(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= media.length) return;
    const copy = [...media];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setMedia(copy);
  }

  async function handleSave() {
    if (!project) return;
    setSaving(true);
    await fetch('/api/admin/projects', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...project,
        tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean),
        editorial_body: sections,
        media,
      }),
    });
    setSaving(false);
    onSaved();
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex justify-end bg-charcoal/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-3xl flex-col overflow-y-auto bg-ivory p-6 text-charcoal shadow-2xl md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between border-b border-stone pb-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-olive">Full Story Editor</p>
            <h2 className="font-serif text-3xl font-light">{project?.title || 'Loading...'}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close editor">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!project ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-olive" />
          </div>
        ) : (
          <div className="space-y-6 pb-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Title</label>
                <input value={project.title} onChange={(e) => setProject({ ...project, title: e.target.value })} className="mt-1 w-full border border-stone bg-surface px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Category</label>
                <select value={project.category} onChange={(e) => setProject({ ...project, category: e.target.value })} className="mt-1 w-full border border-stone bg-surface px-3 py-2 text-xs">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Subtitle</label>
                <input value={project.subtitle || ''} onChange={(e) => setProject({ ...project, subtitle: e.target.value })} className="mt-1 w-full border border-stone bg-surface px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Couple / Client</label>
                <input value={project.couple_or_client || ''} onChange={(e) => setProject({ ...project, couple_or_client: e.target.value })} className="mt-1 w-full border border-stone bg-surface px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Location</label>
                <input value={project.location || ''} onChange={(e) => setProject({ ...project, location: e.target.value })} className="mt-1 w-full border border-stone bg-surface px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Date</label>
                <input value={project.event_date || ''} onChange={(e) => setProject({ ...project, event_date: e.target.value })} className="mt-1 w-full border border-stone bg-surface px-3 py-2 text-xs" />
              </div>
            </div>

            <MediaField
              label="Cover Photograph"
              value={project.cover_image}
              onChange={(url) => setProject({ ...project, cover_image: url })}
            />

            <div>
              <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Short Excerpt</label>
              <input value={project.excerpt || ''} onChange={(e) => setProject({ ...project, excerpt: e.target.value })} className="mt-1 w-full border border-stone bg-surface px-3 py-2 text-xs" />
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Story Introduction</label>
              <textarea rows={4} value={project.story_intro || ''} onChange={(e) => setProject({ ...project, story_intro: e.target.value })} className="mt-1 w-full border border-stone bg-surface p-3 text-xs leading-relaxed" />
            </div>

            <div className="flex flex-wrap gap-6 text-xs">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={project.is_featured} onChange={(e) => setProject({ ...project, is_featured: e.target.checked })} /> Featured on Homepage
              </label>
              <select value={project.status} onChange={(e) => setProject({ ...project, status: e.target.value as 'draft' | 'published' })} className="border border-stone bg-surface px-3 py-1.5 text-xs">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            {/* Editorial Body Sections */}
            <div className="border-t border-stone pt-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-serif text-xl font-light">Editorial Text Sections</h3>
                <button
                  type="button"
                  onClick={() => setSections([...sections, { heading: '', body: '' }])}
                  className="inline-flex items-center gap-1 border border-stone bg-surface px-3 py-1 text-[10px] uppercase tracking-wider hover:border-charcoal"
                >
                  <Plus className="h-3 w-3" /> Add Text Block
                </button>
              </div>
              <div className="space-y-3">
                {sections.map((sec, idx) => (
                  <div key={idx} className="space-y-2 border border-stone bg-surface p-3">
                    <div className="flex gap-2">
                      <input
                        placeholder="Heading"
                        value={sec.heading}
                        onChange={(e) => {
                          const copy = [...sections];
                          copy[idx].heading = e.target.value;
                          setSections(copy);
                        }}
                        className="flex-1 border border-stone bg-ivory px-3 py-1.5 text-xs"
                      />
                      <button type="button" onClick={() => setSections(sections.filter((_, i) => i !== idx))} className="text-muted hover:text-red-700">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Paragraph copy..."
                      value={sec.body}
                      onChange={(e) => {
                        const copy = [...sections];
                        copy[idx].body = e.target.value;
                        setSections(copy);
                      }}
                      className="w-full border border-stone bg-ivory p-2 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Story Gallery Plates */}
            <div className="border-t border-stone pt-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-serif text-xl font-light">Story Photographs ({media.length})</h3>
                <button
                  type="button"
                  onClick={() =>
                    setMedia([
                      ...media,
                      {
                        id: Date.now(),
                        project_id: project.id,
                        image_url: '/images/hero-1.jpg',
                        alt_text: '',
                        caption: '',
                        aspect_ratio: 'landscape',
                        layout_variant: 'full',
                        ai_tags: [],
                        sort_order: media.length + 1,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 border border-stone bg-surface px-3 py-1 text-[10px] uppercase tracking-wider hover:border-charcoal"
                >
                  <Plus className="h-3 w-3" /> Add Photograph
                </button>
              </div>
              <div className="space-y-4">
                {media.map((m, idx) => (
                  <div key={m.id || idx} className="space-y-3 border border-stone bg-surface p-4">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-olive">
                      <span>Photo {idx + 1}</span>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => moveMedia(idx, -1)} disabled={idx === 0} className="disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => moveMedia(idx, 1)} disabled={idx === media.length - 1} className="disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => setMedia(media.filter((_, i) => i !== idx))} className="text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                    <MediaField
                      compact
                      value={m.image_url}
                      onChange={(url) => {
                        const copy = [...media];
                        copy[idx].image_url = url;
                        setMedia(copy);
                      }}
                    />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        placeholder="Caption"
                        value={m.caption}
                        onChange={(e) => {
                          const copy = [...media];
                          copy[idx].caption = e.target.value;
                          setMedia(copy);
                        }}
                        className="border border-stone bg-ivory px-3 py-1.5 text-xs"
                      />
                      <input
                        placeholder="Alt text (SEO)"
                        value={m.alt_text}
                        onChange={(e) => {
                          const copy = [...media];
                          copy[idx].alt_text = e.target.value;
                          setMedia(copy);
                        }}
                        className="border border-stone bg-ivory px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* SEO & Tags */}
            <div className="grid grid-cols-1 gap-3 border-t border-stone pt-5 sm:grid-cols-2">
              <input placeholder="SEO Title" value={project.seo_title || ''} onChange={(e) => setProject({ ...project, seo_title: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
              <input placeholder="Tags (comma separated)" value={tagsText} onChange={(e) => setTagsText(e.target.value)} className="border border-stone bg-surface px-3 py-2 text-xs" />
              <textarea rows={2} placeholder="SEO Description" value={project.seo_description || ''} onChange={(e) => setProject({ ...project, seo_description: e.target.value })} className="border border-stone bg-surface p-2 text-xs sm:col-span-2" />
            </div>

            <div className="sticky bottom-0 flex justify-end gap-3 border-t border-stone bg-ivory py-4">
              <button type="button" onClick={onClose} className="border border-stone px-5 py-2.5 text-[10px] uppercase tracking-widest">Cancel</button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 bg-charcoal px-7 py-2.5 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Story'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
