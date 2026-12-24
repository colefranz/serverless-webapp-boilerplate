'use client';

import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { promptInstall, useCanPromptInstall } from '../lib/pwa/install';
import { useIsIos, useIsStandalone } from '../lib/pwa/standalone';

const TOUCH_TARGET_SX = { minHeight: 44, minWidth: 44 };

export function InstallButton() {
  const canPrompt = useCanPromptInstall();
  const standalone = useIsStandalone();
  const ios = useIsIos();
  const [iosHintOpen, setIosHintOpen] = useState(false);

  if (standalone || (!canPrompt && !ios)) {
    return null;
  }

  return (
    <>
      {canPrompt ? (
        <Button
          color="inherit"
          size="medium"
          aria-label="Install app"
          sx={TOUCH_TARGET_SX}
          onClick={() => void promptInstall()}
        >
          Install
        </Button>
      ) : (
        <Button
          color="inherit"
          size="medium"
          aria-label="How to install app"
          sx={TOUCH_TARGET_SX}
          onClick={() => setIosHintOpen(true)}
        >
          How to install
        </Button>
      )}
      <Dialog
        open={iosHintOpen}
        onClose={() => setIosHintOpen(false)}
        aria-labelledby="ios-install-title"
      >
        <DialogTitle id="ios-install-title">Install on iOS</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Open the Share menu in Safari, then choose &ldquo;Add to Home
            Screen&rdquo;.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIosHintOpen(false)} sx={TOUCH_TARGET_SX}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
