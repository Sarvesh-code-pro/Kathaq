'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ServiceFaq } from '@/lib/types';
import { cn } from '@/lib/utils';

export function ServiceFaqAccordion({ faqs }: { faqs: ServiceFaq[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  if (!faqs || faqs.length === 0) return null;

  return (
    <div className="mt-8 border-t border-stone">
      {faqs.map((faq, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={faq.question} className="border-b border-stone">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="flex w-full items-center justify-between py-4 text-left text-sm font-medium text-charcoal"
              aria-expanded={isOpen}
            >
              <span>{faq.question}</span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-olive transition-transform duration-300',
                  isOpen && 'rotate-180'
                )}
              />
            </button>
            {isOpen && (
              <p className="pb-5 text-sm leading-relaxed text-muted">{faq.answer}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
