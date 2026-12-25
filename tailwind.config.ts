import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ivory: 'var(--color-ivory, #F5F2EB)',
        charcoal: 'var(--color-charcoal, #202420)',
        olive: 'var(--color-olive, #747D64)',
        stone: 'var(--color-stone, #D8D2C8)',
        surface: 'var(--color-surface, #FFFFFF)',
        muted: '#61665C',
        border: '#DDD7CD',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Cormorant Garamond', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'DM Sans', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        editorial: '0.18em',
        wide: '0.12em',
      },
      borderRadius: {
        none: '0px',
        editorial: '2px',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      animation: {
        'fade-in': 'fadeIn 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'slow-zoom': 'slowZoom 12s ease-out forwards',
        'float-line': 'floatLine 2.4s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slowZoom: {
          '0%': { transform: 'scale(1.06)' },
          '100%': { transform: 'scale(1.0)' },
        },
        floatLine: {
          '0%, 100%': { transform: 'scaleY(0.4)', opacity: '0.4' },
          '50%': { transform: 'scaleY(1)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
