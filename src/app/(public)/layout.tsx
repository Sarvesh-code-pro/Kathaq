import React from 'react';
import { getWebsiteSettings } from '@/lib/queries';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ScrollProgress } from '@/components/ui/ScrollProgress';
import { CustomCursor } from '@/components/ui/CustomCursor';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const settings = await getWebsiteSettings();
  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal">
      <ScrollProgress />
      <CustomCursor />
      <Navbar
        brandName={settings.brand.name}
        logoText={settings.brand.logo_text}
        logoUrl={settings.brand.logo_url}
      />
      <main className="flex-1">{children}</main>
      <Footer brand={settings.brand} contact={settings.contact} />
    </div>
  );
}
