'use client';

import React, { useState } from 'react';
import { Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';

interface MediaFieldProps {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  compact?: boolean;
}

export function MediaField({ label, value, onChange, compact = false }: MediaFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState<{ name: string; url: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: fd,
        credentials: 'same-origin',
      });
      const text = await res.text();
      let data: { url?: string; error?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(`Upload failed (${res.status}): unexpected server response.`);
      }
      if (!res.ok || !data.url) throw new Error(data.error || `Upload failed (${res.status}).`);
      onChange(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function openLibrary() {
    setLibraryOpen(true);
    const res = await fetch('/api/admin/upload');
    if (res.ok) {
      const data = await res.json();
      setLibraryItems(data.media || []);
    }
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-[10px] uppercase tracking-[0.18em] text-olive">{label}</label>
      )}
      <div className="flex items-start gap-3">
        <div
          className={`shrink-0 overflow-hidden border border-stone bg-ivory ${
            compact ? 'h-14 w-20' : 'h-20 w-28'
          }`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt={label || 'Preview'} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted">
              <ImageIcon className="h-4 w-4" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/images/... or https://..."
            className="w-full border border-stone bg-ivory px-3 py-1.5 text-xs text-charcoal focus:border-charcoal focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 bg-charcoal px-3 py-1.5 text-[10px] uppercase tracking-wider text-ivory hover:bg-olive">
              {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
              {uploading ? 'Uploading...' : 'Upload'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => handleUpload(e.target.files?.[0])}
              />
            </label>
            <button
              type="button"
              onClick={openLibrary}
              className="inline-flex items-center gap-1.5 border border-stone bg-surface px-3 py-1.5 text-[10px] uppercase tracking-wider text-charcoal hover:border-charcoal"
            >
              <ImageIcon className="h-3 w-3" /> Library
            </button>
          </div>
          {error && <p className="text-[11px] text-red-700">{error}</p>}
        </div>
      </div>

      {libraryOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-charcoal/70 p-4 backdrop-blur-sm"
          onClick={() => setLibraryOpen(false)}
        >
          <div
            className="max-h-[82vh] w-full max-w-3xl overflow-y-auto border border-stone bg-ivory p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-2xl font-light">Media Library</h3>
              <button type="button" onClick={() => setLibraryOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {libraryItems.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => {
                    onChange(item.url);
                    setLibraryOpen(false);
                  }}
                  className="group border border-stone bg-surface p-1 text-left transition-colors hover:border-charcoal"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.url} alt={item.name} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  <p className="mt-1 truncate text-[10px] text-muted">{item.name}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
