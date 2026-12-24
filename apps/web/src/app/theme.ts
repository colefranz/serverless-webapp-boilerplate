import { createTheme } from '@mui/material/styles';
import { themeBackground } from '../lib/theme-colors';

export { themeBackground };

export const theme = createTheme({
  palette: {
    mode: 'dark',
    background: { default: themeBackground },
  },
});
