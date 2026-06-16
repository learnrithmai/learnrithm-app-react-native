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
          dark: '#1D4ED8',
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
        success: '#059669',
        warning: '#F59E0B',
        error: '#DC2626',
        info: '#0891B2',
        // Additional background colors
        'bg-screen': '#F8FAFC',
        'bg-card': '#FFFFFF',
        'bg-input': '#F1F5F9',
        'bg-input-focused': '#EFF6FF',
        // Text colors
        'text-primary': '#0F172A',
        'text-secondary': '#64748B',
        'text-tertiary': '#94A3B8',
        // Border colors
        'border-default': '#E2E8F0',
        'border-error': '#DC2626',
        'border-focused': '#2563EB',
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
        'dm-sans': ['DMSans_400Regular'],
        playfair: ['PlayfairDisplay_700Bold'],
      },

      fontSize: {
        hero: [
          '34px',
          { lineHeight: '40px', fontFamily: 'PlayfairDisplay_700Bold' },
        ],
        title: [
          '26px',
          {
            lineHeight: '32px',
            fontFamily: 'DMSans_400Regular',
            fontWeight: '700',
          },
        ],
        subtitle: [
          '20px',
          {
            lineHeight: '28px',
            fontFamily: 'DMSans_400Regular',
            fontWeight: '600',
          },
        ],
        body: ['16px', { lineHeight: '24px', fontFamily: 'DMSans_400Regular' }],
        'body-small': [
          '14px',
          { lineHeight: '20px', fontFamily: 'DMSans_400Regular' },
        ],
        label: [
          '14px',
          {
            lineHeight: '20px',
            fontFamily: 'DMSans_400Regular',
            fontWeight: '600',
          },
        ],
        button: [
          '16px',
          {
            lineHeight: '24px',
            fontFamily: 'DMSans_400Regular',
            fontWeight: '600',
          },
        ],
      },

      boxShadow: {
        card: {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 2,
        },
        button: {
          shadowColor: '#2563EB',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.2,
          shadowRadius: 12,
          elevation: 4,
        },
        input: {
          shadowColor: '#2563EB',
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
