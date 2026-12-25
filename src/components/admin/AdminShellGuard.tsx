'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AdminSidebar } from './AdminSidebar';

export function AdminShellGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLogin = pathname === '/admin/login';
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [checked, setChecked] = useState(isLogin);

  useEffect(() => {
    if (isLogin) {
      setChecked(true);
      return;
    }
    fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => {
        if (!res.ok) throw new Error('unauth');
        return res.json();
      })
      .then((data) => {
        if (!data?.user) throw new Error('unauth');
        setUser(data.user);
        setChecked(true);
      })
      .catch(() => {
        window.location.replace('/admin/login');
      });
  }, [isLogin, pathname]);

  if (isLogin) return <>{children}</>;

  if (!checked || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory text-charcoal">
        <Loader2 className="h-5 w-5 animate-spin text-olive" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal lg:flex-row">
      <AdminSidebar user={user} />
      <div className="min-w-0 flex-1 overflow-x-hidden p-6 md:p-10">{children}</div>
    </div>
  );
}
