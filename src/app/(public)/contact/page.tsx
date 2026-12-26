import React from 'react';
import type { Metadata } from 'next';
import { getWebsiteSettings } from '@/lib/queries';
import { ContactFormClient } from '@/components/contact/ContactFormClient';
import { Reveal } from '@/components/ui/Motion';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Check availability and request a custom quotation from Kathaq.',
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: { service?: string };
}) {
  const { contact } = await getWebsiteSettings();

  return (
    <div className="bg-ivory pb-24 pt-28 md:pt-32">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <Reveal variant="left" className="lg:col-span-4">
            <h1 className="font-serif text-4xl font-light md:text-5xl">Contact</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Tell us about your event and preferred date. We respond within 24 hours.
            </p>
            <div className="mt-8 space-y-4 border-t border-stone pt-6 text-sm text-muted">
              <p>
                <a href={`mailto:${contact.email}`} className="text-charcoal hover:opacity-75">
                  {contact.email}
                </a>
              </p>
              <p>{contact.phone}</p>
              <p>{contact.address}</p>
            </div>
          </Reveal>

          <Reveal variant="up" delay={120} className="lg:col-span-8">
            <ContactFormClient initialService={searchParams.service} />
          </Reveal>
        </div>
      </div>
    </div>
  );
}
