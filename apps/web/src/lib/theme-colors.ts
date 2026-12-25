export const themeColors = {
  primary: {
    main: '#6B9E78',
    light: '#8FBC9A',
    dark: '#4D7A59',
  },
  secondary: '#A688C4',
  success: '#78A89A',
  warning: '#D99B52',
  info: '#C27D63',
  canvas: '#12110F',
  surface: '#1C1A17',
  ink: '#EFECE6',
  inkMuted: '#9E978D',
  border: '#2E2A24',
} as const;

export const themeBackground = themeColors.canvas;
