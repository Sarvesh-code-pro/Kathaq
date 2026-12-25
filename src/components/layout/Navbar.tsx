'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavbarProps {
  brandName: string;
  logoText: string;
  logoUrl?: string;
}

const NAV_LINKS = [
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/films', label: 'Films' },
  { href: '/services', label: 'Services' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export function Navbar({ brandName, logoText, logoUrl }: NavbarProps) {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const overHero = isHome && !scrolled && !menuOpen;

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-all duration-300',
          overHero
            ? 'bg-gradient-to-b from-charcoal/50 to-transparent py-5 text-ivory'
            : 'border-b border-stone bg-ivory py-4 text-charcoal'
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6">
          <Link
            href="/"
            className="font-serif text-2xl tracking-[0.2em] transition-opacity hover:opacity-75"
            aria-label={brandName}
          >
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={brandName} className="h-6 w-auto object-contain" />
            ) : (
              <span>{logoText || 'KATHAQ'}</span>
            )}
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'text-[12px] tracking-wide transition-opacity hover:opacity-100',
                    active ? 'font-medium opacity-100 underline underline-offset-4' : 'opacity-80'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/gallery/elena-and-matteo-2026"
              className={cn(
                'border px-4 py-1.5 text-[12px] tracking-wide transition-colors',
                overHero
                  ? 'border-ivory/50 text-ivory hover:bg-ivory hover:text-charcoal'
                  : 'border-charcoal/30 text-charcoal hover:bg-charcoal hover:text-ivory'
              )}
            >
              Client Gallery
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center md:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Simple mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-between bg-ivory px-6 pb-10 pt-24 text-charcoal md:hidden">
          <nav className="flex flex-col gap-5">
            {[{ href: '/', label: 'Home' }, ...NAV_LINKS].map((item) => (
              <Link key={item.href} href={item.href} className="font-serif text-3xl">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="space-y-3 border-t border-stone pt-6 text-sm">
            <Link href="/gallery/elena-and-matteo-2026" className="block font-medium">
              Client Gallery
            </Link>
            <Link href="/admin/login" className="block text-muted">
              Studio Admin
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
