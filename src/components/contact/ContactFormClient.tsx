'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

const EVENT_TYPES = [
  'Wedding Photography',
  'Pre-Wedding Photography',
  'Engagement Photography',
  'Cinematic Filmmaking',
  'Portrait Photography',
  'Event Photography',
  'Commercial Photography',
];

const SERVICE_OPTIONS = [
  'Wedding Photography',
  'Pre-Wedding Session',
  'Engagement Coverage',
  'Cinematic Film',
  'Editorial Portraits',
  'Event Reportage',
  'Commercial Campaign',
  'Heirloom Linen Album',
];

const BUDGETS = [
  'Under $2,500',
  '$2,500 – $5,000',
  '$5,000 – $9,000',
  '$9,000 – $15,000',
  '$15,000+',
];

export function ContactFormClient({ initialService }: { initialService?: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [eventType, setEventType] = useState(
    EVENT_TYPES.find((t) => initialService && t.toLowerCase().includes(initialService.toLowerCase())) ||
      'Wedding Photography'
  );
  const [eventDate, setEventDate] = useState('');
  const [location, setLocation] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>(
    initialService ? [initialService] : ['Wedding Photography']
  );
  const [budget, setBudget] = useState('$5,000 – $9,000');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const toggleService = (label: string) => {
    setSelectedServices((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone,
          event_type: eventType,
          event_date: eventDate,
          location,
          required_services: selectedServices,
          estimated_budget: budget,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to submit enquiry. Please review your entries.');
      } else {
        setSuccess(data.message || 'Thank you. We will respond within 24 hours.');
        setName('');
        setEmail('');
        setPhone('');
        setEventDate('');
        setLocation('');
        setMessage('');
      }
    } catch {
      setError('Network error. Please try again in a moment.');
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="border border-stone bg-surface p-10 md:p-14">
        <CheckCircle2 className="h-9 w-9 text-olive stroke-[1.5]" />
        <h2 className="mt-6 font-serif text-4xl font-light text-charcoal">
          Your enquiry has been received.
        </h2>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted">{success}</p>
        <button
          type="button"
          onClick={() => setSuccess(null)}
          className="editorial-link mt-8 text-[11px] uppercase tracking-[0.2em]"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  const inputClass =
    'w-full border-b border-stone bg-transparent py-3 text-sm text-charcoal placeholder:text-muted/60 focus:border-charcoal focus:outline-none transition-colors';
  const labelClass = 'block text-[10px] uppercase tracking-[0.22em] text-olive mb-1';

  return (
    <form onSubmit={handleSubmit} className="space-y-8 border border-stone bg-surface p-8 md:p-12">
      {error && (
        <div role="alert" className="border-l-2 border-red-700 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div>
          <label htmlFor="name" className={labelClass}>Full Name / Couple Names *</label>
          <input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Clara & Julian" className={inputClass} />
        </div>
        <div>
          <label htmlFor="email" className={labelClass}>Email Address *</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputClass} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div>
          <label htmlFor="phone" className={labelClass}>Phone / WhatsApp</label>
          <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+44 7700 900123" className={inputClass} />
        </div>
        <div>
          <label htmlFor="eventType" className={labelClass}>Event / Commission Type *</label>
          <select id="eventType" value={eventType} onChange={(e) => setEventType(e.target.value)} className={inputClass}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        <div>
          <label htmlFor="eventDate" className={labelClass}>Preferred Date</label>
          <input id="eventDate" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="location" className={labelClass}>Venue / Location</label>
          <input id="location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Tuscany, London, Udaipur..." className={inputClass} />
        </div>
        <div>
          <label htmlFor="budget" className={labelClass}>Estimated Budget</label>
          <select id="budget" value={budget} onChange={(e) => setBudget(e.target.value)} className={inputClass}>
            {BUDGETS.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <span className={labelClass}>Required Services</span>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {SERVICE_OPTIONS.map((srv) => {
            const active = selectedServices.includes(srv);
            return (
              <button
                key={srv}
                type="button"
                onClick={() => toggleService(srv)}
                className={`border px-3.5 py-2 text-xs transition-colors ${
                  active
                    ? 'border-charcoal bg-charcoal text-ivory'
                    : 'border-stone text-muted hover:border-charcoal hover:text-charcoal'
                }`}
              >
                {srv}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="message" className={labelClass}>Tell us about your story & vision</label>
        <textarea
          id="message"
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share the atmosphere you're drawn to, guest count, multi-day plans, or any questions..."
          className={inputClass}
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-3 bg-charcoal px-10 py-4 text-[11px] uppercase tracking-[0.22em] text-ivory transition-colors hover:bg-olive disabled:opacity-60 sm:w-auto"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {submitting ? 'Sending Enquiry...' : 'Send Enquiry'}
      </button>
    </form>
  );
}
