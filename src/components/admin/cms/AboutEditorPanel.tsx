'use client';

import React from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { MediaField } from '../MediaField';
import type { StudioAboutSettings } from '@/lib/types';

interface AboutEditorPanelProps {
  about: StudioAboutSettings;
  onChange: (next: StudioAboutSettings) => void;
  onSave: () => void;
}

export function AboutEditorPanel({ about, onChange, onSave }: AboutEditorPanelProps) {
  return (
    <div className="space-y-8">
      <div className="space-y-4 border border-stone bg-surface p-6">
        <h2 className="font-serif text-2xl font-light">Lead Photographer & Story</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Lead Name</label>
            <input value={about.lead_name} onChange={(e) => onChange({ ...about, lead_name: e.target.value })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Lead Role</label>
            <input value={about.lead_role} onChange={(e) => onChange({ ...about, lead_role: e.target.value })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <MediaField label="Lead Portrait Photograph" value={about.portrait_image} onChange={(url) => onChange({ ...about, portrait_image: url })} />
          <MediaField label="Behind-the-Scenes Studio Photo" value={about.bts_image} onChange={(url) => onChange({ ...about, bts_image: url })} />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Philosophy Headline</label>
          <input value={about.philosophy_title} onChange={(e) => onChange({ ...about, philosophy_title: e.target.value })} className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs" />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Philosophy Body</label>
          <textarea rows={3} value={about.philosophy_body} onChange={(e) => onChange({ ...about, philosophy_body: e.target.value })} className="mt-1 w-full border border-stone bg-ivory p-3 text-xs" />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-[0.18em] text-olive">Studio Biography</label>
          <textarea rows={3} value={about.biography} onChange={(e) => onChange({ ...about, biography: e.target.value })} className="mt-1 w-full border border-stone bg-ivory p-3 text-xs" />
        </div>
      </div>

      {/* Process Steps */}
      <div className="space-y-4 border border-stone bg-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-light">Creative Process Steps</h2>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...about,
                approach_steps: [
                  ...about.approach_steps,
                  { step: String(about.approach_steps.length + 1).padStart(2, '0'), title: '', body: '' },
                ],
              })
            }
            className="inline-flex items-center gap-1 border border-stone px-3 py-1.5 text-[10px] uppercase tracking-wider"
          >
            <Plus className="h-3 w-3" /> Add Step
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {about.approach_steps.map((s, idx) => (
            <div key={idx} className="space-y-2 border border-stone bg-ivory/60 p-4">
              <div className="flex gap-2">
                <input value={s.step} onChange={(e) => { const c = [...about.approach_steps]; c[idx].step = e.target.value; onChange({ ...about, approach_steps: c }); }} className="w-14 border border-stone bg-surface px-2 py-1 text-xs" />
                <input placeholder="Step title" value={s.title} onChange={(e) => { const c = [...about.approach_steps]; c[idx].title = e.target.value; onChange({ ...about, approach_steps: c }); }} className="flex-1 border border-stone bg-surface px-2 py-1 text-xs" />
                <button type="button" onClick={() => onChange({ ...about, approach_steps: about.approach_steps.filter((_, i) => i !== idx) })} className="text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              <textarea rows={2} value={s.body} onChange={(e) => { const c = [...about.approach_steps]; c[idx].body = e.target.value; onChange({ ...about, approach_steps: c }); }} className="w-full border border-stone bg-surface p-2 text-xs" />
            </div>
          ))}
        </div>
      </div>

      {/* Team Members */}
      <div className="space-y-4 border border-stone bg-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-light">Team Profiles</h2>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...about,
                team: [...about.team, { name: '', role: '', bio: '', image: '/images/studio-photographer.jpg' }],
              })
            }
            className="inline-flex items-center gap-1 border border-stone px-3 py-1.5 text-[10px] uppercase tracking-wider"
          >
            <Plus className="h-3 w-3" /> Add Member
          </button>
        </div>
        <div className="space-y-4">
          {about.team.map((m, idx) => (
            <div key={idx} className="space-y-3 border border-stone bg-ivory/60 p-4">
              <div className="flex justify-end">
                <button type="button" onClick={() => onChange({ ...about, team: about.team.filter((_, i) => i !== idx) })} className="text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input placeholder="Name" value={m.name} onChange={(e) => { const c = [...about.team]; c[idx].name = e.target.value; onChange({ ...about, team: c }); }} className="border border-stone bg-surface px-3 py-2 text-xs" />
                <input placeholder="Role" value={m.role} onChange={(e) => { const c = [...about.team]; c[idx].role = e.target.value; onChange({ ...about, team: c }); }} className="border border-stone bg-surface px-3 py-2 text-xs" />
              </div>
              <MediaField compact label="Portrait" value={m.image} onChange={(url) => { const c = [...about.team]; c[idx].image = url; onChange({ ...about, team: c }); }} />
              <textarea rows={2} placeholder="Bio" value={m.bio} onChange={(e) => { const c = [...about.team]; c[idx].bio = e.target.value; onChange({ ...about, team: c }); }} className="w-full border border-stone bg-surface p-2 text-xs" />
            </div>
          ))}
        </div>
      </div>

      <button type="button" onClick={onSave} className="inline-flex items-center gap-2 bg-charcoal px-8 py-3 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive">
        <Save className="h-3.5 w-3.5" /> Save Entire About Page
      </button>
    </div>
  );
}
