/** @type {import('tailwindcss').Config} */

// Helper to safely load nativewind preset - handles VS Code extension resolution issues
let presets = [];
try {
  presets = [require('nativewind/preset')];
} catch (e) {
  // VS Code Tailwind extension may fail to resolve nativewind in some cases
  // This is safe - the preset will be loaded at runtime by the actual app
  console.warn(
    'Could not load nativewind/preset in config context - this is normal for IDE inspection'
  );
}

module.exports = {
  darkMode: 'class',
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: [
    './src/App.tsx',
    './src/app/**/*.{js,jsx,ts,tsx}',
    './src/components/**/*.{js,jsx,ts,tsx}',
    './src/lib/**/*.{js,jsx,ts,tsx}',
    './src/context/**/*.{js,jsx,ts,tsx}',
    './src/services/**/*.{js,jsx,ts,tsx}',
    './src/styles/**/*.{js,jsx,ts,tsx}',
  ],
  presets: presets,
  theme: {
    extend: {
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          light: '#EFF6FF',
          dark: '#0254B3',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
          light: '#F5F3FF',
          dark: '#6D28D9',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        // Legacy Learnrithm colors (for backwards compatibility)
        success: '#198754',
        warning: '#FFC107',
        error: '#DC3545',
        info: '#0DCAF0',
        // Additional background colors
        'bg-screen': '#F8FAFC',
        'bg-card': '#FFFFFF',
        'bg-input': '#F1F5F9',
        'bg-input-focused': '#EFF6FF',
        // Text colors
        'text-primary': '#0A0910',
        'text-secondary': '#6C6B70',
        'text-tertiary': '#94A3B8',
        // Border colors
        'border-default': '#E1E1E2',
        'border-error': '#DC3545',
        'border-focused': '#0269E0',
      },

      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        xxl: '48px',
        xxxl: '64px',
      },

      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        xs: '6px',
        xl: '28px',
        '2xl': '32px',
        full: '9999px',
      },

      fontFamily: {
        'dm-sans': ['Syne_400Regular'],
        syne: ['Syne_400Regular'],
        urbanist: ['Urbanist_600SemiBold'],
        playfair: ['Urbanist_600SemiBold'],
      },

      fontSize: {
        hero: [
          '34px',
          { lineHeight: '40px', fontFamily: 'Urbanist_600SemiBold' },
        ],
        title: [
          '26px',
          {
            lineHeight: '32px',
            fontFamily: 'Urbanist_600SemiBold',
          },
        ],
        subtitle: [
          '20px',
          {
            lineHeight: '28px',
            fontFamily: 'Syne_500Medium',
          },
        ],
        body: ['16px', { lineHeight: '24px', fontFamily: 'Syne_400Regular' }],
        'body-small': [
          '14px',
          { lineHeight: '20px', fontFamily: 'Syne_400Regular' },
        ],
        label: [
          '14px',
          {
            lineHeight: '20px',
            fontFamily: 'Syne_500Medium',
          },
        ],
        button: [
          '16px',
          {
            lineHeight: '24px',
            fontFamily: 'Syne_500Medium',
          },
        ],
      },

      boxShadow: {
        card: {
          shadowColor: '#0A0910',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 2,
        },
        button: {
          shadowColor: '#0269E0',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.2,
          shadowRadius: 12,
          elevation: 4,
        },
        input: {
          shadowColor: '#0269E0',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.12,
          shadowRadius: 8,
          elevation: 2,
        },
      },
    },
  },
  plugins: [],
};
