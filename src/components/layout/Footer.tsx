import React from 'react';
import Link from 'next/link';
import type { StudioBrandSettings, StudioContactSettings } from '@/lib/types';

interface FooterProps {
  brand: StudioBrandSettings;
  contact: StudioContactSettings;
}

export function Footer({ brand, contact }: FooterProps) {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-stone bg-ivory text-charcoal">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          <div>
            <p className="font-serif text-2xl tracking-[0.2em]">{brand.logo_text || 'KATHAQ'}</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
              {brand.tagline}. Weddings, portraits, and films across Europe, India, and worldwide.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted md:justify-center">
            <Link href="/portfolio" className="hover:text-charcoal">Portfolio</Link>
            <Link href="/films" className="hover:text-charcoal">Films</Link>
            <Link href="/services" className="hover:text-charcoal">Services</Link>
            <Link href="/about" className="hover:text-charcoal">About</Link>
            <Link href="/contact" className="hover:text-charcoal">Contact</Link>
            <Link href="/gallery/elena-and-matteo-2026" className="hover:text-charcoal">Client Gallery</Link>
            <Link href="/admin/login" className="hover:text-charcoal">Admin</Link>
          </div>

          <div className="space-y-1 text-sm text-muted md:text-right">
            <p>
              <a href={`mailto:${contact.email}`} className="hover:text-charcoal">
                {contact.email}
              </a>
            </p>
            <p>{contact.phone}</p>
            <p className="pt-2 text-xs text-muted/80">© {year} {brand.name}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
