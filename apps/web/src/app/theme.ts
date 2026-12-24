import { createTheme } from '@mui/material/styles';

export const themeBackground = '#12110F';

export const theme = createTheme({
  palette: {
    mode: 'dark',
    background: { default: themeBackground },
  },
});
