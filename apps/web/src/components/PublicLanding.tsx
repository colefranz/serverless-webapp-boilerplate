import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { withBasePath } from '../lib/base-path';

const FEATURES = [
  {
    title: 'Stored on this device',
    description: 'Your items live in this browser and stay under your control.',
  },
  {
    title: 'Back up your way',
    description: 'Export a backup file or move data with a transfer code.',
  },
  {
    title: 'Works offline',
    description:
      'An installable, open-source PWA that keeps working without a connection.',
  },
] as const;

export function PublicLanding() {
  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center' }}>
        <Box
          component="img"
          src={withBasePath('/icons/icon-192.png')}
          alt="Local-first items"
          width={96}
          height={96}
          sx={{ borderRadius: 4, border: 1, borderColor: 'divider' }}
        />
        <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
          Welcome to Local-first items
        </Typography>
        <Typography color="text.secondary">
          A local-first, browser-only item list that keeps your data on your own
          device.
        </Typography>
        <Button
          component={Link}
          href="/onboarding"
          variant="contained"
          size="large"
          fullWidth
        >
          Get started
        </Button>
      </Stack>
      <Stack spacing={2} sx={{ mt: 4 }}>
        {FEATURES.map((feature) => (
          <Card key={feature.title} variant="outlined">
            <CardContent>
              <Typography component="h2" variant="subtitle1">
                {feature.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {feature.description}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Stack>
    </Container>
  );
}
