import { Box, Container, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { InstallButton } from './InstallButton';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 'appBar',
          backgroundColor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Container maxWidth="sm">
          <Stack
            direction="row"
            sx={{
              height: 56,
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Typography component="h1" variant="h6" sx={{ fontWeight: 700 }}>
              Local-first items
            </Typography>
            <InstallButton />
          </Stack>
        </Container>
      </Box>
      <Container
        component="main"
        maxWidth="sm"
        sx={{ display: 'flex', flexDirection: 'column', flex: 1, py: 4 }}
      >
        {children}
      </Container>
    </Box>
  );
}
