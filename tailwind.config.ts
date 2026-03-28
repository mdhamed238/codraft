import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          900: '#1A1A2E',
          950: '#0F0F23',
        },
        accent: {
          50:  '#EFF2FE',
          500: '#4F6EF7',
          600: '#3A56D4',
        },
        user: {
          1: '#2563EB',
          2: '#D97706',
          3: '#16A34A',
          4: '#DC2626',
          5: '#7C3AED',
          6: '#0891B2',
          7: '#BE185D',
          8: '#065F46',
        },
        surface: {
          0: '#F8F8F8',
          1: '#F0F0F0',
        },
        border: {
          DEFAULT: '#E2E2E2',
        },
        success: '#16A34A',
        warning: '#D97706',
        danger:  '#DC2626',
      },
      borderRadius: {
        sm:   '2px',
        md:   '6px',
        lg:   '10px',
        xl:   '16px',
        full: '9999px',
      },
      fontFamily: {
        sans: ['Virgil', 'cursive', 'ui-sans-serif', 'system-ui'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        xs:    ['10px', { lineHeight: '1.5' }],
        sm:    ['12px', { lineHeight: '1.5' }],
        base:  ['14px', { lineHeight: '1.6' }],
        lg:    ['18px', { lineHeight: '1.35' }],
        xl:    ['24px', { lineHeight: '1.25' }],
        '2xl': ['32px', { lineHeight: '1.15', letterSpacing: '-0.02em' }],
      },
      spacing: {
        xs:   '4px',
        sm:   '8px',
        'md-':'12px',
        md:   '16px',
        lg:   '24px',
        xl:   '32px',
        '2xl':'48px',
        '3xl':'64px',
      },
    },
  },
  plugins: [],
}

export default config
