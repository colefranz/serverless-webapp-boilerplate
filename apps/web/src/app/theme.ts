import {
  createTheme,
  alpha,
  darken,
  lighten,
  type PaletteColor,
} from '@mui/material/styles';
import { themeBackground, themeColors } from '../lib/theme-colors';

export { themeBackground };

const paletteColor = (main: string): PaletteColor => ({
  main,
  light: lighten(main, 0.2),
  dark: darken(main, 0.2),
  contrastText: themeColors.canvas,
});

const inputAccent = (main: string) => ({
  '&:hover .MuiOutlinedInput-notchedOutline': {
    borderColor: alpha(main, 0.5),
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: main,
    borderWidth: 1.5,
    boxShadow: `0 0 0 4px ${alpha(main, 0.1)}`,
  },
});

const outlinedButtonVariant = (main: string) => ({
  borderColor: alpha(main, 0.35),
  backgroundColor: alpha(main, 0.03),
  '&:hover': {
    borderColor: main,
    backgroundColor: alpha(main, 0.08),
  },
  '&:active': {
    backgroundColor: alpha(main, 0.12),
  },
});

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      ...themeColors.primary,
      contrastText: themeColors.canvas,
    },
    secondary: {
      main: themeColors.secondary,
      contrastText: themeColors.canvas,
    },
    success: {
      main: themeColors.success,
    },
    warning: {
      main: themeColors.warning,
    },
    info: paletteColor(themeColors.info),
    background: {
      default: themeColors.canvas,
      paper: themeColors.surface,
    },
    text: {
      primary: themeColors.ink,
      secondary: themeColors.inkMuted,
    },
    divider: themeColors.border,
  },

  shape: {
    borderRadius: 14,
  },

  typography: {
    fontFamily:
      'var(--app-font-face), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: {
      fontWeight: 700,
      color: themeColors.ink,
    },
    h5: {
      fontWeight: 700,
    },
    h6: {
      fontWeight: 600,
    },
    subtitle1: {
      fontWeight: 600,
    },
    body1: {
      fontSize: '0.95rem',
      lineHeight: 1.5,
    },
    body2: {
      fontSize: '0.85rem',
      color: themeColors.inkMuted,
      fontVariantNumeric: 'tabular-nums',
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: themeColors.canvas,
          color: themeColors.ink,
          WebkitFontSmoothing: 'antialiased',
        },
      },
    },

    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderRadius: 16,
          border: `1px solid ${themeColors.border}`,
          boxShadow: '0 2px 12px rgba(24, 28, 26, 0.03)',
        },
        outlined: {
          border: `1px solid ${themeColors.border}`,
        },
      },
    },

    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 12,
          padding: '10px 18px',
          transition: 'all 0.2s cubic-bezier(0.2, 0, 0, 1)',
        },
        outlined: {
          borderColor: themeColors.border,
          backgroundColor: themeColors.surface,
        },
      },
      variants: [
        {
          props: { variant: 'contained', color: 'primary' },
          style: {
            '&:hover': {
              backgroundColor: themeColors.primary.dark,
              transform: 'translateY(-1px)',
            },
          },
        },
        {
          props: { variant: 'outlined', color: 'primary' },
          style: outlinedButtonVariant(themeColors.primary.main),
        },
        {
          props: { variant: 'outlined', color: 'info' },
          style: outlinedButtonVariant(themeColors.info),
        },
      ],
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: themeColors.surface,
          borderRadius: 16,
          boxShadow: '0 2px 10px rgba(24, 28, 26, 0.03)',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: themeColors.border,
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
          },
          '&.MuiInputBase-colorPrimary': inputAccent(themeColors.primary.main),
          '&.MuiInputBase-colorInfo': inputAccent(themeColors.info),
        },
      },
    },

    MuiLinearProgress: {
      styleOverrides: {
        root: {
          height: 8,
          borderRadius: 999,
          backgroundColor: alpha(themeColors.ink, 0.07),
        },
        bar: {
          borderRadius: 999,
        },
      },
    },

    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          color: themeColors.inkMuted,
          transition: 'all 0.15s ease',
          '&:hover': {
            backgroundColor: alpha(themeColors.primary.main, 0.08),
            color: themeColors.primary.main,
          },
        },
        colorPrimary: {
          color: themeColors.primary.main,
          '&:hover': {
            backgroundColor: alpha(themeColors.primary.main, 0.12),
            color: themeColors.primary.light,
          },
        },
      },
    },

    MuiChip: {
      styleOverrides: {
        label: {
          fontSize: '0.8rem',
          fontWeight: 500,
        },
      },
    },

    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderColor: themeColors.border,
          color: themeColors.inkMuted,
          '&.Mui-selected': {
            backgroundColor: themeColors.primary.main,
            color: themeColors.canvas,
            borderColor: themeColors.primary.main,
            '&:hover': {
              backgroundColor: themeColors.primary.dark,
            },
          },
        },
      },
    },
  },
});
