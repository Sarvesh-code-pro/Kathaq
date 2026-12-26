'use client';

import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

type RevealVariant = 'up' | 'fade' | 'left' | 'right' | 'scale';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  variant?: RevealVariant;
  once?: boolean;
}

export function Reveal({
  children,
  className,
  delay = 0,
  variant = 'up',
  once = true,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) io.unobserve(el);
          } else if (!once) {
            setVisible(false);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once]);

  const hiddenStyles: Record<RevealVariant, string> = {
    up: 'opacity-0 translate-y-7',
    fade: 'opacity-0',
    left: 'opacity-0 -translate-x-7',
    right: 'opacity-0 translate-x-7',
    scale: 'opacity-0 scale-[0.96]',
  };

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={cn(
        'transition-[opacity,transform] duration-[900ms] ease-editorial will-change-transform',
        visible ? 'opacity-100 translate-x-0 translate-y-0 scale-100' : hiddenStyles[variant],
        className
      )}
    >
      {children}
    </div>
  );
}

interface ImageCurtainProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  direction?: 'up' | 'left';
}

/**
 * Magazine-style clip-path curtain reveal with gentle inner image settle.
 * Strictly GPU-composited (`clip-path` + `transform`) for silky 60fps.
 */
export function ImageCurtain({
  children,
  className,
  delay = 0,
  direction = 'up',
}: ImageCurtainProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRevealed(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealed(true);
          io.unobserve(el);
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -30px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const closedClip =
    direction === 'left' ? 'inset(0 100% 0 0)' : 'inset(12% 0 0 0)';

  return (
    <div
      ref={ref}
      className={cn('relative overflow-hidden', className)}
      style={{
        clipPath: revealed ? 'inset(0 0 0 0)' : closedClip,
        opacity: revealed ? 1 : 0,
        transition: `clip-path 1.05s cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, opacity 0.7s ease ${delay}ms`,
        willChange: 'clip-path, opacity',
      }}
    >
      <div
        className="h-full w-full"
        style={{
          transform: revealed ? 'scale(1)' : 'scale(1.08)',
          transition: `transform 1.35s cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
          willChange: 'transform',
        }}
      >
        {children}
      </div>
    </div>
  );
}

interface ParallaxFrameProps {
  children: React.ReactNode;
  className?: string;
  speed?: number; // px range e.g. 28
}

/**
 * Lightweight rAF scroll parallax wrapper for hero/feature frames.
 */
export function ParallaxFrame({ children, className, speed = 28 }: ParallaxFrameProps) {
  const ref = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outer = ref.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    const update = () => {
      const rect = outer.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const progress = Math.max(-1, Math.min(1, (rect.top + rect.height / 2 - vh / 2) / vh));
      const y = progress * speed;
      inner.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(1.06)`;
      rafId = 0;
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [speed]);

  return (
    <div ref={ref} className={cn('relative overflow-hidden', className)}>
      <div ref={innerRef} className="h-full w-full will-change-transform">
        {children}
      </div>
    </div>
  );
}

interface MagneticWrapProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

/**
 * Subtle desktop pointer magnetic hover wrapper for key buttons/links.
 */
export function MagneticWrap({ children, className, strength = 0.18 }: MagneticWrapProps) {
  const ref = useRef<HTMLDivElement>(null);

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  }

  function handleLeave() {
    if (ref.current) ref.current.style.transform = 'translate3d(0, 0, 0)';
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={cn('inline-block transition-transform duration-300 ease-editorial will-change-transform', className)}
    >
      {children}
    </div>
  );
}
