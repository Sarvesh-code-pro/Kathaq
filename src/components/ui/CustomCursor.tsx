'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * Refined contextual cursor badge on desktop devices.
 * Appears only when hovering elements with `data-cursor="Label"`.
 */
export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;
    setEnabled(true);

    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;
    let rafId = 0;

    const tick = () => {
      curX += (targetX - curX) * 0.16;
      curY += (targetY - curY) * 0.16;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
      if (Math.abs(targetX - curX) > 0.2 || Math.abs(targetY - curY) > 0.2) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      const el = (e.target as HTMLElement | null)?.closest?.('[data-cursor]') as HTMLElement | null;
      setLabel(el?.getAttribute('data-cursor') || null);
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onLeave = () => setLabel(null);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className={`pointer-events-none fixed left-0 top-0 z-[95] hidden items-center justify-center rounded-full bg-charcoal/90 px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-ivory transition-opacity duration-200 md:flex ${
        label ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
      }`}
      style={{ transitionProperty: 'opacity, transform', transitionDuration: '260ms' }}
    >
      {label || ''}
    </div>
  );
}
