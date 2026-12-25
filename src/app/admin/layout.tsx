import React from 'react';
import type { Metadata } from 'next';
import { AdminShellGuard } from '@/components/admin/AdminShellGuard';

export const metadata: Metadata = {
  title: 'Studio Dashboard',
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <AdminShellGuard>{children}</AdminShellGuard>;
}
