// Navigation theme interface for React Navigation
interface NavigationTheme {
  dark: boolean;
  colors: {
    primary: string;
    background: string;
    card: string;
    text: string;
    border: string;
    notification: string;
  };
  fonts: {
    regular: {
      fontFamily: string;
      fontWeight: string;
    };
    medium: {
      fontFamily: string;
      fontWeight: string;
    };
    bold: {
      fontFamily: string;
      fontWeight: string;
    };
    heavy: {
      fontFamily: string;
      fontWeight: string;
    };
  };
}

export const theme = {
  light: {
    background: 'hsl(210 40% 98%)',
    foreground: 'hsl(222 47% 11%)',
    card: 'hsl(0 0% 100%)',
    'card-foreground': 'hsl(222 47% 11%)',
    popover: 'hsl(0 0% 100%)',
    'popover-foreground': 'hsl(222 47% 11%)',
    primary: 'hsl(221 83% 53%)',
    'primary-foreground': 'hsl(0 0% 100%)',
    secondary: 'hsl(263 70% 58%)',
    'secondary-foreground': 'hsl(0 0% 100%)',
    muted: 'hsl(214 32% 91%)',
    'muted-foreground': 'hsl(215 16% 47%)',
    accent: 'hsl(213 100% 96%)',
    'accent-foreground': 'hsl(222 47% 11%)',
    destructive: 'hsl(0 72% 51%)',
    'destructive-foreground': 'hsl(0 0% 100%)',
    border: 'hsl(213 27% 84%)',
    input: 'hsl(214 32% 91%)',
    ring: 'hsl(221 83% 53%)',
    notification: 'hsl(221 83% 53%)',
    radius: '0.625rem',
  },
  dark: {
    background: 'hsl(222 47% 11%)',
    foreground: 'hsl(210 40% 98%)',
    card: 'hsl(215 28% 17%)',
    'card-foreground': 'hsl(210 40% 98%)',
    popover: 'hsl(215 28% 17%)',
    'popover-foreground': 'hsl(210 40% 98%)',
    primary: 'hsl(213 94% 68%)',
    'primary-foreground': 'hsl(0 0% 100%)',
    secondary: 'hsl(263 70% 67%)',
    'secondary-foreground': 'hsl(0 0% 100%)',
    muted: 'hsl(215 28% 25%)',
    'muted-foreground': 'hsl(215 20% 65%)',
    accent: 'hsl(215 50% 23%)',
    'accent-foreground': 'hsl(210 40% 98%)',
    destructive: 'hsl(0 63% 61%)',
    'destructive-foreground': 'hsl(0 0% 100%)',
    border: 'hsl(215 28% 25%)',
    input: 'hsl(215 28% 25%)',
    ring: 'hsl(213 94% 68%)',
    notification: 'hsl(213 94% 68%)',
    radius: '0.625rem',
  },
} as const;

export type Theme = typeof theme;

export const NAV_THEME: Record<'light' | 'dark', NavigationTheme> = {
  light: {
    dark: false,
    colors: {
      primary: theme.light.primary,
      background: theme.light.background,
      card: theme.light.card,
      text: theme.light.foreground,
      border: theme.light.border,
      notification: theme.light.notification,
    },
    fonts: {
      regular: {
        fontFamily: 'Nunito_400Regular',
        fontWeight: '400' as const,
      },
      medium: {
        fontFamily: 'Nunito_600SemiBold',
        fontWeight: '600' as const,
      },
      bold: {
        fontFamily: 'Nunito_700Bold',
        fontWeight: '700' as const,
      },
      heavy: {
        fontFamily: 'Nunito_800ExtraBold',
        fontWeight: '800' as const,
      },
    },
  },
  dark: {
    dark: true,
    colors: {
      primary: theme.dark.primary,
      background: theme.dark.background,
      card: theme.dark.card,
      text: theme.dark.foreground,
      border: theme.dark.border,
      notification: theme.dark.notification,
    },
    fonts: {
      regular: {
        fontFamily: 'Nunito_400Regular',
        fontWeight: '400' as const,
      },
      medium: {
        fontFamily: 'Nunito_600SemiBold',
        fontWeight: '600' as const,
      },
      bold: {
        fontFamily: 'Nunito_700Bold',
        fontWeight: '700' as const,
      },
      heavy: {
        fontFamily: 'Nunito_800ExtraBold',
        fontWeight: '800' as const,
      },
    },
  },
};
