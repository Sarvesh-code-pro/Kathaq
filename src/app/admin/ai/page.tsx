'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Search, Sparkles, Copy } from 'lucide-react';
import type { ProjectAiSuggestion } from '@/lib/ai';

export default function AdminAiPage() {
  const [provider, setProvider] = useState<string>('local');
  const [title, setTitle] = useState('Elena & Matteo — Val d’Orcia');
  const [location, setLocation] = useState('Tuscany, Italy');
  const [category, setCategory] = useState('Weddings');
  const [notes, setNotes] = useState('Olive grove ceremony, limestone courtyard, beeswax candlelight dinner');
  const [suggestion, setSuggestion] = useState<ProjectAiSuggestion | null>(null);
  const [generating, setGenerating] = useState(false);

  const [dupCount, setDupCount] = useState<number | null>(null);
  const [duplicates, setDuplicates] = useState<Record<string, unknown>[][]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Record<string, unknown>[]>([]);

  useEffect(() => {
    fetch('/api/admin/ai?mode=duplicates')
      .then((r) => r.json())
      .then((d) => {
        setProvider(d.provider || 'local');
        setDuplicates(d.duplicates || []);
        setDupCount(d.totalScanned ?? 0);
      });
  }, []);

  async function runAssistant(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    const res = await fetch('/api/admin/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, location, category, notes }),
    });
    const data = await res.json();
    setSuggestion(data.suggestion || null);
    setGenerating(false);
  }

  async function runSearch(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/admin/ai?mode=search&q=${encodeURIComponent(searchQuery)}`);
    const data = await res.json();
    setSearchResults(data.results || []);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Optional & Modular AI</p>
          <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">AI Studio Assistant</h1>
        </div>
        <span className="border border-stone bg-surface px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-olive">
          Active Engine: {provider === 'local' ? 'Local Studio Analyzer (No API Required)' : provider.toUpperCase()}
        </span>
      </div>

      {/* Portfolio Copy & SEO Generator */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form onSubmit={runAssistant} className="space-y-4 border border-stone bg-surface p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-serif text-2xl font-light">
            <Sparkles className="h-4 w-4 text-olive" /> Portfolio Assistant
          </h2>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Project title" className="w-full border border-stone bg-ivory px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-3">
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="border border-stone bg-ivory px-3 py-2 text-xs" />
          </div>
          <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Key scenes, lighting, textures..." className="w-full border border-stone bg-ivory p-3 text-xs" />
          <button type="submit" disabled={generating} className="inline-flex items-center gap-2 bg-charcoal px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive">
            {generating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Generate Editable Drafts
          </button>
        </form>

        <div className="space-y-4 border border-stone bg-surface p-6 lg:col-span-7">
          {!suggestion ? (
            <p className="py-12 text-center font-serif text-xl italic text-muted">
              Generate story introductions, SEO metadata, social captions, and suggested image tags. All suggestions remain editable before publishing.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-olive">Story Introduction</p>
                <textarea defaultValue={suggestion.story_intro} rows={3} className="mt-1 w-full border border-stone bg-ivory p-3 leading-relaxed" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-olive">SEO Title & Meta Description</p>
                <input defaultValue={suggestion.seo_title} className="mt-1 w-full border border-stone bg-ivory px-3 py-2" />
                <textarea defaultValue={suggestion.seo_description} rows={2} className="mt-2 w-full border border-stone bg-ivory p-2" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-olive">Suggested Photo Caption</p>
                <input defaultValue={suggestion.photo_caption} className="mt-1 w-full border border-stone bg-ivory px-3 py-2" />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-olive">Social Caption</p>
                  <button type="button" onClick={() => navigator.clipboard?.writeText(suggestion.social_caption)} className="inline-flex items-center gap-1 text-[10px] underline">
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <textarea defaultValue={suggestion.social_caption} rows={2} className="mt-1 w-full border border-stone bg-ivory p-2" />
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {suggestion.tags.map((tag) => (
                  <span key={tag} className="bg-ivory px-2.5 py-1 text-[10px] text-charcoal">#{tag}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Intelligent Media Organization: Natural Search + Duplicate Scanner */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="border border-stone bg-surface p-6 lg:col-span-7">
          <h2 className="font-serif text-2xl font-light">Natural-Language Media Search</h2>
          <form onSubmit={runSearch} className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder='Try "candlelit dinner" or "romantic outdoor couple"...'
                className="w-full border border-stone bg-ivory py-2.5 pl-9 pr-3 text-xs"
              />
            </div>
            <button type="submit" className="bg-charcoal px-5 py-2.5 text-[10px] uppercase tracking-wider text-ivory">
              Search
            </button>
          </form>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {searchResults.map((r) => (
              <div key={String(r.id)} className="border border-stone p-2 text-[10px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={String(r.preview_url)} alt={String(r.filename)} className="aspect-[4/3] w-full object-cover" />
                <p className="mt-1.5 truncate font-medium">{String(r.filename)}</p>
                <p className="text-muted">{String(r.ai_category || 'Gallery')}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-stone bg-surface p-6 lg:col-span-5">
          <h2 className="font-serif text-2xl font-light">Duplicate Photograph Scanner</h2>
          <p className="mt-1 text-xs text-muted">
            SHA-256 content-hash scan across {dupCount ?? 0} private photographs.
          </p>
          {duplicates.length === 0 ? (
            <p className="mt-6 border border-olive/30 bg-ivory p-4 text-xs text-olive">
              ✓ No duplicate photographs detected across your private galleries.
            </p>
          ) : (
            <div className="mt-4 space-y-3 text-xs">
              {duplicates.map((grp, i) => (
                <div key={i} className="border border-amber-300 bg-amber-50 p-3">
                  <p className="font-medium">Duplicate Group {i + 1}</p>
                  <ul className="mt-1 list-disc pl-4">
                    {grp.map((item) => (
                      <li key={String(item.id)}>{String(item.filename)} ({String(item.gallery_title)})</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
