import { AppBar, Container, Toolbar, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { InstallButton } from './InstallButton';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <AppBar position="sticky" color="default">
        <Toolbar>
          <Typography
            component="h1"
            variant="h6"
            className="font-semibold"
            sx={{ flexGrow: 1 }}
          >
            Local-first items
          </Typography>
          <InstallButton />
        </Toolbar>
      </AppBar>
      <Container
        component="main"
        maxWidth="sm"
        sx={{ display: 'flex', flexDirection: 'column', flex: 1, py: 3 }}
      >
        {children}
      </Container>
    </div>
  );
}
