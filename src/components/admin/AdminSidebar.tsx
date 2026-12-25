'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Images,
  FileEdit,
  CalendarDays,
  FileText,
  Sparkles,
  ShieldCheck,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/crm', label: 'Enquiries & CRM', icon: Users },
  { href: '/admin/galleries', label: 'Client Galleries', icon: Images },
  { href: '/admin/content', label: 'Site Editor', icon: FileEdit },
  { href: '/admin/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/admin/quotations', label: 'Quotations', icon: FileText },
  { href: '/admin/ai', label: 'AI Assistant', icon: Sparkles },
  { href: '/admin/audit', label: 'Audit Logs', icon: ShieldCheck },
];

export function AdminSidebar({ user }: { user: { name: string; email: string; role: string } }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  }

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-stone bg-charcoal text-ivory lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between px-6 py-6 lg:block">
        <Link href="/admin" className="font-serif text-2xl tracking-[0.24em] text-ivory">
          KATHAQ
        </Link>
        <p className="text-[10px] uppercase tracking-[0.22em] text-ivory/45 lg:mt-1">Studio Manager</p>
      </div>

      <nav className="flex flex-1 gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:px-4 lg:py-4">
        {NAV.map((item) => {
          const active =
            item.href === '/admin'
              ? pathname === '/admin'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex shrink-0 items-center gap-3 px-3 py-2.5 text-xs tracking-wide transition-colors',
                active
                  ? 'bg-ivory text-charcoal'
                  : 'text-ivory/70 hover:bg-ivory/10 hover:text-ivory'
              )}
            >
              <Icon className="h-4 w-4 shrink-0 stroke-[1.5]" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="hidden border-t border-ivory/10 p-5 lg:block">
        <div className="mb-4">
          <p className="text-sm font-medium text-ivory">{user.name}</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-ivory/50">{user.role}</p>
        </div>
        <div className="space-y-2 text-xs">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 text-ivory/65 hover:text-ivory"
          >
            <ExternalLink className="h-3.5 w-3.5" /> View Live Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 text-ivory/65 hover:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>
    </aside>
  );
}
