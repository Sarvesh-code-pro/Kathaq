'use client';

import React, { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, Plus, Trash2 } from 'lucide-react';
import type { QuotationItem, QuotationRecord } from '@/lib/types';
import { calculateQuoteTotals, formatCurrency } from '@/lib/utils';

const PACKAGE_TEMPLATES: { name: string; items: Omit<QuotationItem, 'id'>[] }[] = [
  {
    name: 'Signature Wedding Weekend',
    items: [
      { title: 'Full-Weekend Wedding Photography', description: 'Two photographers, welcome supper + 12h ceremony & dinner', quantity: 1, unitPrice: 6800 },
      { title: 'Cinematic Feature Film', description: '8-minute graded film + teaser + natural audio', quantity: 1, unitPrice: 4600 },
      { title: 'Linen Heirloom Album', description: '12x12 archival cotton rag, 80 pages', quantity: 1, unitPrice: 950 },
    ],
  },
  {
    name: 'Intimate Elopement',
    items: [
      { title: 'Editorial Elopement Coverage', description: '6 hours of documentary & portrait coverage', quantity: 1, unitPrice: 3600 },
      { title: 'Private Delivery Gallery', description: 'Password-protected archival downloads', quantity: 1, unitPrice: 0 },
    ],
  },
  {
    name: 'Commercial Brand Campaign',
    items: [
      { title: 'Art Direction & Production Day', description: 'Full-day studio or location photography', quantity: 1, unitPrice: 4200 },
      { title: 'Digital & Print Licensing', description: '2-year global editorial & web usage', quantity: 1, unitPrice: 1200 },
    ],
  },
];

function downloadQuotationPdf(q: QuotationRecord) {
  const doc = new jsPDF();
  doc.setFillColor(245, 242, 235);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setTextColor(32, 36, 32);
  doc.setFont('times', 'normal');
  doc.setFontSize(26);
  doc.text('KATHAQ', 20, 28);
  doc.setFontSize(9);
  doc.setTextColor(116, 125, 100);
  doc.text('EDITORIAL PHOTOGRAPHY & CINEMA', 20, 35);

  doc.setTextColor(32, 36, 32);
  doc.setFontSize(12);
  doc.text(`QUOTATION ${q.quote_number}`, 140, 28);
  doc.setFontSize(9);
  doc.text(`Status: ${q.status.toUpperCase()}`, 140, 35);

  doc.setDrawColor(216, 210, 200);
  doc.line(20, 44, 190, 44);

  doc.setFontSize(11);
  doc.text(`Prepared for: ${q.client_name}`, 20, 56);
  doc.setFontSize(9);
  doc.text(q.client_email, 20, 62);
  if (q.event_type) doc.text(`Commission: ${q.event_type}`, 20, 69);
  if (q.event_date) doc.text(`Event Date: ${q.event_date}`, 140, 56);
  if (q.valid_until) doc.text(`Valid Until: ${q.valid_until}`, 140, 62);

  let y = 86;
  doc.setFontSize(9);
  doc.setTextColor(116, 125, 100);
  doc.text('DESCRIPTION', 20, y);
  doc.text('QTY', 135, y);
  doc.text('AMOUNT', 190, y, { align: 'right' });
  y += 4;
  doc.line(20, y, 190, y);
  y += 9;

  doc.setTextColor(32, 36, 32);
  q.items.forEach((item) => {
    doc.setFontSize(11);
    doc.text(item.title, 20, y);
    doc.text(String(item.quantity), 137, y);
    doc.text(formatCurrency(item.quantity * item.unitPrice, q.currency), 190, y, { align: 'right' });
    if (item.description) {
      y += 5;
      doc.setFontSize(8.5);
      doc.setTextColor(97, 102, 92);
      doc.text(item.description.slice(0, 95), 20, y);
      doc.setTextColor(32, 36, 32);
    }
    y += 12;
  });

  doc.line(20, y, 190, y);
  y += 10;
  doc.setFontSize(10);
  doc.text('Subtotal:', 140, y);
  doc.text(formatCurrency(q.subtotal, q.currency), 190, y, { align: 'right' });
  if (q.discount_value > 0) {
    y += 7;
    doc.text('Discount:', 140, y);
    doc.text(
      q.discount_type === 'percent' ? `-${q.discount_value}%` : `-${formatCurrency(q.discount_value, q.currency)}`,
      190,
      y,
      { align: 'right' }
    );
  }
  if (q.tax_percent > 0) {
    y += 7;
    doc.text(`Tax (${q.tax_percent}%):`, 140, y);
    doc.text('Included', 190, y, { align: 'right' });
  }
  y += 10;
  doc.setFontSize(14);
  doc.text('Total Investment:', 125, y);
  doc.text(formatCurrency(q.total, q.currency), 190, y, { align: 'right' });

  if (q.notes) {
    y += 20;
    doc.setFontSize(9);
    doc.setTextColor(97, 102, 92);
    const lines = doc.splitTextToSize(q.notes, 170);
    doc.text(lines, 20, y);
  }

  doc.save(`${q.quote_number}.pdf`);
}

export default function AdminQuotationsPage() {
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [eventType, setEventType] = useState('Wedding Photography');
  const [eventDate, setEventDate] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [discountType, setDiscountType] = useState<'fixed' | 'percent'>('fixed');
  const [discountValue, setDiscountValue] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [notes, setNotes] = useState('30% retainer reserves your commission date. Travel quoted separately where applicable.');
  const [items, setItems] = useState<QuotationItem[]>([
    { id: '1', title: 'Full-Weekend Wedding Photography', description: 'Two editorial photographers + private gallery', quantity: 1, unitPrice: 5800 },
  ]);

  async function load() {
    const res = await fetch('/api/admin/quotations');
    if (res.ok) setQuotations((await res.json()).quotations || []);
  }

  useEffect(() => {
    load();
    const params = new URLSearchParams(window.location.search);
    if (params.get('client')) setClientName(params.get('client') || '');
    if (params.get('email')) setClientEmail(params.get('email') || '');
    if (params.get('event')) setEventType(params.get('event') || '');
  }, []);

  const totals = calculateQuoteTotals(items, discountType, discountValue, taxPercent);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/quotations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: clientName,
        client_email: clientEmail,
        event_type: eventType,
        event_date: eventDate,
        currency,
        items,
        discount_type: discountType,
        discount_value: discountValue,
        tax_percent: taxPercent,
        notes,
        status: 'draft',
      }),
    });
    if (res.ok) {
      setClientName('');
      setClientEmail('');
      load();
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div className="border-b border-stone pb-6">
        <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Proposals & PDF Export</p>
        <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">Quotations</h1>
      </div>

      {/* Quote Builder */}
      <form onSubmit={handleSave} className="space-y-6 border border-stone bg-surface p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl font-light">Create Custom Quotation</h2>
          <div className="flex flex-wrap gap-2">
            {PACKAGE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() =>
                  setItems(tpl.items.map((it, i) => ({ ...it, id: `${Date.now()}-${i}` })))
                }
                className="border border-stone bg-ivory px-3 py-1.5 text-[10px] uppercase tracking-wider hover:border-charcoal"
              >
                + {tpl.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <input required placeholder="Client Name *" value={clientName} onChange={(e) => setClientName(e.target.value)} className="border border-stone bg-ivory px-3 py-2 text-xs" />
          <input required type="email" placeholder="Client Email *" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} className="border border-stone bg-ivory px-3 py-2 text-xs" />
          <input placeholder="Event Type" value={eventType} onChange={(e) => setEventType(e.target.value)} className="border border-stone bg-ivory px-3 py-2 text-xs" />
          <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="border border-stone bg-ivory px-3 py-2 text-xs" />
        </div>

        <div className="space-y-3">
          {items.map((item, idx) => (
            <div key={item.id} className="grid grid-cols-1 gap-2 border-b border-stone/60 pb-3 md:grid-cols-12">
              <input
                value={item.title}
                placeholder="Service item"
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx].title = e.target.value;
                  setItems(copy);
                }}
                className="border border-stone bg-ivory px-3 py-2 text-xs md:col-span-4"
              />
              <input
                value={item.description}
                placeholder="Short description"
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx].description = e.target.value;
                  setItems(copy);
                }}
                className="border border-stone bg-ivory px-3 py-2 text-xs md:col-span-4"
              />
              <input
                type="number"
                min={1}
                value={item.quantity}
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx].quantity = Number(e.target.value) || 1;
                  setItems(copy);
                }}
                className="border border-stone bg-ivory px-3 py-2 text-xs md:col-span-1"
              />
              <input
                type="number"
                min={0}
                value={item.unitPrice}
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx].unitPrice = Number(e.target.value) || 0;
                  setItems(copy);
                }}
                className="border border-stone bg-ivory px-3 py-2 text-xs md:col-span-2"
              />
              <button
                type="button"
                onClick={() => setItems(items.filter((_, i) => i !== idx))}
                className="flex items-center justify-center text-muted hover:text-red-700 md:col-span-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setItems([...items, { id: String(Date.now()), title: '', description: '', quantity: 1, unitPrice: 0 }])
            }
            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-olive hover:text-charcoal"
          >
            <Plus className="h-3.5 w-3.5" /> Add Line Item
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="border border-stone bg-ivory p-3 text-xs md:col-span-7"
          />
          <div className="space-y-2 text-xs md:col-span-5">
            <div className="grid grid-cols-3 gap-2">
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="border border-stone bg-ivory px-2 py-1.5">
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="INR">INR</option>
              </select>
              <select value={discountType} onChange={(e) => setDiscountType(e.target.value as 'fixed' | 'percent')} className="border border-stone bg-ivory px-2 py-1.5">
                <option value="fixed">Discount $</option>
                <option value="percent">Discount %</option>
              </select>
              <input type="number" min={0} value={discountValue} onChange={(e) => setDiscountValue(Number(e.target.value) || 0)} className="border border-stone bg-ivory px-2 py-1.5" />
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-muted">Tax %</span>
              <input type="number" min={0} max={50} value={taxPercent} onChange={(e) => setTaxPercent(Number(e.target.value) || 0)} className="w-20 border border-stone bg-ivory px-2 py-1 text-right" />
            </div>
            <div className="flex items-center justify-between border-t border-stone pt-3 font-serif text-2xl">
              <span>Total</span>
              <span>{formatCurrency(totals.total, currency)}</span>
            </div>
          </div>
        </div>

        <button type="submit" className="bg-charcoal px-8 py-3 text-[10px] uppercase tracking-[0.22em] text-ivory hover:bg-olive">
          Save Quotation
        </button>
      </form>

      {/* Existing Quotations */}
      <div className="divide-y divide-stone border border-stone bg-surface">
        {quotations.map((q) => (
          <div key={q.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-mono text-xs text-olive">{q.quote_number}</p>
              <p className="font-serif text-2xl font-light">{q.client_name}</p>
              <p className="text-xs text-muted">{q.event_type} · {q.client_email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <p className="font-serif text-2xl">{formatCurrency(q.total, q.currency)}</p>
              <select
                value={q.status}
                onChange={async (e) => {
                  await fetch('/api/admin/quotations', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: q.id, status: e.target.value }),
                  });
                  load();
                }}
                className="border border-stone bg-ivory px-2.5 py-1.5 text-[10px] uppercase tracking-wider"
              >
                {['draft', 'sent', 'accepted', 'declined', 'expired'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => downloadQuotationPdf(q)}
                className="inline-flex items-center gap-1.5 border border-charcoal px-4 py-1.5 text-[10px] uppercase tracking-wider hover:bg-charcoal hover:text-ivory"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
