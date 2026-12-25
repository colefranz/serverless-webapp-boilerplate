'use client';

import {
  Avatar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  ButtonBase,
  Chip,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useSignOut } from '../hooks/useSignOut';
import { APP_HEADER_HEIGHT } from '../lib/app-header';
import { useActiveUser } from '../lib/auth';
import { stripBasePath } from '../lib/base-path';
import {
  SAFE_AREA_BOTTOM,
  SAFE_AREA_LEFT,
  SAFE_AREA_RIGHT,
  SAFE_AREA_TOP,
} from '../lib/safe-area';
import { AccountIcon, HomeIcon, LogoutIcon, SettingsIcon } from './AppIcons';

const NAV_ITEMS = [
  { href: '/home', label: 'Home', icon: <HomeIcon /> },
  { href: '/account', label: 'Account', icon: <AccountIcon /> },
] as const;

const CHROMELESS_PREFIXES = ['/onboarding'] as const;

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

function isChromeless(pathname: string): boolean {
  return CHROMELESS_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function getActiveHref(pathname: string): string | false {
  const match = NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  return match?.href ?? false;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = normalizePathname(stripBasePath(usePathname()));
  const user = useActiveUser();
  const signOut = useSignOut();
  const [menuAnchorEl, setMenuAnchorEl] = useState<HTMLElement | null>(null);
  const activeUser = typeof user === 'string' ? user : null;

  if (isChromeless(pathname)) {
    return <>{children}</>;
  }

  const activeHref = getActiveHref(pathname);

  const handleLogout = () => {
    setMenuAnchorEl(null);
    signOut();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 'appBar',
          pt: SAFE_AREA_TOP,
          pl: SAFE_AREA_LEFT,
          pr: SAFE_AREA_RIGHT,
          backgroundColor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Stack
          direction="row"
          sx={{
            width: '100%',
            maxWidth: 600,
            mx: 'auto',
            px: 2,
            height: APP_HEADER_HEIGHT,
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
            <Stack
              direction="row"
              component={Link}
              href={activeUser ? '/home' : '/'}
              sx={{
                alignItems: 'center',
                color: 'inherit',
                textDecoration: 'none',
                '&:hover': { color: 'primary.main' },
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Local-first items
              </Typography>
            </Stack>
            {activeUser && (
              <Box
                component="nav"
                aria-label="Primary"
                sx={{ display: { xs: 'none', md: 'flex' } }}
              >
                <Tabs value={activeHref} sx={{ minHeight: 48 }}>
                  {NAV_ITEMS.map((item) => (
                    <Tab
                      key={item.href}
                      component={Link}
                      href={item.href}
                      value={item.href}
                      label={item.label}
                      sx={{ minHeight: 48 }}
                    />
                  ))}
                </Tabs>
              </Box>
            )}
          </Stack>
          {activeUser && (
            <>
              <ButtonBase
                aria-label={`Account for ${activeUser}`}
                aria-haspopup="menu"
                aria-expanded={menuAnchorEl ? 'true' : undefined}
                onClick={(event) =>
                  setMenuAnchorEl(event.currentTarget as HTMLElement)
                }
                sx={{ borderRadius: 999, minHeight: 44, minWidth: 44 }}
              >
                <Chip
                  avatar={
                    <Avatar sx={{ textTransform: 'uppercase' }}>
                      {activeUser.charAt(0)}
                    </Avatar>
                  }
                  label={activeUser}
                  variant="outlined"
                  sx={{
                    maxWidth: 160,
                    textTransform: 'capitalize',
                    '& .MuiChip-label': {
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    },
                  }}
                />
              </ButtonBase>
              <Menu
                anchorEl={menuAnchorEl}
                open={Boolean(menuAnchorEl)}
                onClose={() => setMenuAnchorEl(null)}
              >
                <MenuItem
                  component={Link}
                  href="/account"
                  onClick={() => setMenuAnchorEl(null)}
                >
                  <SettingsIcon fontSize="small" sx={{ mr: 1.5 }} />
                  Account
                </MenuItem>
                <MenuItem onClick={handleLogout}>
                  <LogoutIcon fontSize="small" sx={{ mr: 1.5 }} />
                  Sign out
                </MenuItem>
              </Menu>
            </>
          )}
        </Stack>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          pl: SAFE_AREA_LEFT,
          pr: SAFE_AREA_RIGHT,
          pb: {
            xs: activeUser ? `calc(72px + ${SAFE_AREA_BOTTOM})` : 0,
            md: 0,
          },
        }}
      >
        {children}
      </Box>

      {activeUser && (
        <Paper
          component="nav"
          aria-label="Primary"
          elevation={0}
          sx={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 'appBar',
            display: { xs: 'block', md: 'none' },
            pb: SAFE_AREA_BOTTOM,
            pl: SAFE_AREA_LEFT,
            pr: SAFE_AREA_RIGHT,
            border: 0,
            borderTop: 1,
            borderColor: 'divider',
            borderRadius: 0,
            boxShadow: 'none',
          }}
        >
          <BottomNavigation value={activeHref} showLabels>
            {NAV_ITEMS.map((item) => (
              <BottomNavigationAction
                key={item.href}
                component={Link}
                href={item.href}
                value={item.href}
                label={item.label}
                icon={item.icon}
                aria-current={activeHref === item.href ? 'page' : undefined}
              />
            ))}
          </BottomNavigation>
        </Paper>
      )}
    </Box>
  );
}
