import type { Metadata } from 'next';
import { Cormorant_Garamond, DM_Sans } from 'next/font/google';
import './globals.css';
import { getWebsiteSettings } from '@/lib/queries';
import { GrainOverlay } from '@/components/ui/GrainOverlay';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getWebsiteSettings();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: settings.seo.site_title,
      template: settings.seo.title_template || `%s · ${settings.brand.name}`,
    },
    description: settings.seo.default_description,
    openGraph: {
      type: 'website',
      title: settings.seo.site_title,
      description: settings.seo.default_description,
      images: [settings.seo.og_image || '/images/hero-1.jpg'],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getWebsiteSettings();
  const colors = settings.brand.colors;

  const cssVars = {
    '--color-ivory': colors?.ivory || '#F5F2EB',
    '--color-charcoal': colors?.charcoal || '#202420',
    '--color-olive': colors?.olive || '#747D64',
    '--color-stone': colors?.stone || '#D8D2C8',
    '--color-surface': colors?.surface || '#FFFFFF',
  } as React.CSSProperties;

  return (
    <html lang="en" className={`${cormorant.variable} ${dmSans.variable}`} style={cssVars}>
      <body className="min-h-screen bg-ivory font-sans text-charcoal antialiased">
        <GrainOverlay />
        {children}
      </body>
    </html>
  );
}
