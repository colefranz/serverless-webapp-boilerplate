'use client';

import { Container, Paper, Stack, Typography } from '@mui/material';

export default function HomePage() {
  return (
    <Container
      maxWidth="sm"
      className="flex min-h-full flex-1 flex-col justify-center py-10"
    >
      <Paper className="p-6 sm:p-8">
        <Stack spacing={2}>
          <Typography component="h1" variant="h4" className="font-semibold">
            Local-first boilerplate
          </Typography>
          <Typography color="text.secondary">
            A browser-only starter backed by IndexedDB and localStorage.
          </Typography>
        </Stack>
      </Paper>
    </Container>
  );
}
