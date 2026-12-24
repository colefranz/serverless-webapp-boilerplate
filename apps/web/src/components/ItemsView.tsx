'use client';

import type { ItemRecord } from '@branz/contracts';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  List,
  ListItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { useId, useState, type FormEvent } from 'react';
import { ItemsError } from '../core/items';
import { useItemMutations, useItems } from '../hooks/useItems';
import { useSettings } from '../lib/settings/settings-context';
import { useStorageState } from '../lib/storage/storage-context';

function itemsErrorMessage(error: unknown): string {
  if (error instanceof ItemsError) {
    switch (error.code) {
      case 'not_found':
        return 'That item no longer exists.';
      case 'deleted':
        return 'That item is already archived.';
      case 'not_deleted':
        return 'Item is already active.';
      case 'invalid':
        return 'Check the item name and notes, then try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}

function LoadingItems() {
  return (
    <Stack spacing={1} sx={{ alignItems: 'center', py: 2 }}>
      <CircularProgress size={24} aria-label="Loading items" />
      <Typography color="text.secondary">Loading items…</Typography>
    </Stack>
  );
}

function ItemsContent() {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [actionError, setActionError] = useState<unknown>(null);
  const archivedPanelId = useId();
  const { data, isPending, error: listError } = useItems();
  const { create, update, softDelete, restore } = useItemMutations();
  const {
    settings,
    update: updateSettings,
    error: settingsError,
    hydrated,
  } = useSettings();
  const [archivedOverride, setArchivedOverride] = useState<boolean | null>(
    null,
  );
  const archivedExpanded = archivedOverride ?? settings.showArchivedByDefault;
  const items = data ?? [];
  const activeItems = items.filter((item) => item.deletedAt === null);
  const archivedItems = items.filter((item) => item.deletedAt !== null);

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);
    create.mutate(
      { name, notes },
      {
        onSuccess: () => {
          setName('');
          setNotes('');
        },
        onError: (error) => setActionError(error),
      },
    );
  }

  function startEdit(item: ItemRecord) {
    setActionError(null);
    setEditingId(item.id);
    setEditName(item.name);
    setEditNotes(item.notes);
  }

  function cancelEdit() {
    setActionError(null);
    setEditingId(null);
  }

  function handleUpdate(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    setActionError(null);
    update.mutate(
      { id, draft: { name: editName, notes: editNotes } },
      {
        onSuccess: () => setEditingId(null),
        onError: (error) => setActionError(error),
      },
    );
  }

  function handleDelete(id: string) {
    setActionError(null);
    softDelete.mutate(id, {
      onError: (error) => setActionError(error),
    });
  }

  function handleRestore(id: string) {
    setActionError(null);
    restore.mutate(id, {
      onError: (error) => setActionError(error),
    });
  }

  return (
    <Stack spacing={2}>
      {actionError ? (
        <Alert severity="error">{itemsErrorMessage(actionError)}</Alert>
      ) : null}

      {settingsError ? <Alert severity="error">{settingsError}</Alert> : null}

      <FormControlLabel
        control={
          <Switch
            checked={settings.showArchivedByDefault}
            disabled={!hydrated}
            onChange={(event) => {
              setArchivedOverride(null);
              updateSettings({
                showArchivedByDefault: event.target.checked,
              });
            }}
          />
        }
        label="Expand archived items by default"
      />

      <Paper variant="outlined" sx={{ p: 2 }}>
        <form onSubmit={handleCreate}>
          <Stack spacing={1.5}>
            <TextField
              label="Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              fullWidth
              size="small"
              disabled={create.isPending}
            />
            <TextField
              label="Notes (optional)"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              fullWidth
              multiline
              minRows={2}
              size="small"
              disabled={create.isPending}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={create.isPending || name.trim().length === 0}
            >
              {create.isPending ? 'Adding…' : 'Add item'}
            </Button>
          </Stack>
        </form>
      </Paper>

      {isPending ? (
        <LoadingItems />
      ) : listError ? (
        <Alert severity="error">{itemsErrorMessage(listError)}</Alert>
      ) : (
        <>
          <Box component="section" aria-labelledby="active-items-heading">
            <Typography
              id="active-items-heading"
              component="h2"
              variant="h6"
              sx={{ mb: 1 }}
            >
              Active items
            </Typography>
            {activeItems.length === 0 ? (
              <Typography color="text.secondary">
                No active items yet. Add one above.
              </Typography>
            ) : (
              <List disablePadding aria-label="Active items">
                {activeItems.map((item) => (
                  <ListItem
                    key={item.id}
                    divider
                    sx={{ px: 0, display: 'block' }}
                  >
                    {editingId === item.id ? (
                      <form onSubmit={(event) => handleUpdate(event, item.id)}>
                        <Stack spacing={1.5}>
                          <TextField
                            label="Edit name"
                            value={editName}
                            onChange={(event) =>
                              setEditName(event.target.value)
                            }
                            required
                            fullWidth
                            size="small"
                            disabled={update.isPending}
                          />
                          <TextField
                            label="Edit notes (optional)"
                            value={editNotes}
                            onChange={(event) =>
                              setEditNotes(event.target.value)
                            }
                            fullWidth
                            multiline
                            minRows={2}
                            size="small"
                            disabled={update.isPending}
                          />
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ justifyContent: 'flex-end' }}
                          >
                            <Button
                              type="button"
                              size="small"
                              onClick={cancelEdit}
                              disabled={update.isPending}
                              aria-label={`Cancel editing ${item.name}`}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              size="small"
                              variant="contained"
                              disabled={
                                update.isPending || editName.trim().length === 0
                              }
                              aria-label={`Save ${item.name}`}
                            >
                              Save
                            </Button>
                          </Stack>
                        </Stack>
                      </form>
                    ) : (
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{
                          width: '100%',
                          justifyContent: 'space-between',
                          alignItems: { xs: 'stretch', sm: 'flex-start' },
                        }}
                      >
                        <Box>
                          <Typography
                            component="h3"
                            variant="subtitle1"
                            sx={{ fontWeight: 600 }}
                          >
                            {item.name}
                          </Typography>
                          {item.notes ? (
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              sx={{ whiteSpace: 'pre-wrap' }}
                            >
                              {item.notes}
                            </Typography>
                          ) : null}
                        </Box>
                        <Stack direction="row" spacing={1}>
                          <Button
                            size="small"
                            onClick={() => startEdit(item)}
                            aria-label={`Edit ${item.name}`}
                          >
                            Edit
                          </Button>
                          <Button
                            size="small"
                            color="error"
                            onClick={() => handleDelete(item.id)}
                            disabled={softDelete.isPending}
                            aria-label={`Delete ${item.name}`}
                          >
                            Delete
                          </Button>
                        </Stack>
                      </Stack>
                    )}
                  </ListItem>
                ))}
              </List>
            )}
          </Box>

          {archivedItems.length > 0 ? (
            <Accordion
              disableGutters
              expanded={archivedExpanded}
              onChange={(_, expanded) => setArchivedOverride(expanded)}
            >
              <AccordionSummary
                id={`${archivedPanelId}-header`}
                aria-controls={`${archivedPanelId}-content`}
              >
                <Typography component="span" variant="subtitle1">
                  Archived ({archivedItems.length})
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <List disablePadding aria-label="Archived items">
                  {archivedItems.map((item) => (
                    <ListItem
                      key={item.id}
                      divider
                      sx={{ px: 0, display: 'block' }}
                    >
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{
                          width: '100%',
                          justifyContent: 'space-between',
                          alignItems: { xs: 'stretch', sm: 'flex-start' },
                        }}
                      >
                        <Box>
                          <Typography component="h3" variant="subtitle1">
                            {item.name}
                          </Typography>
                          {item.notes ? (
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              sx={{ whiteSpace: 'pre-wrap' }}
                            >
                              {item.notes}
                            </Typography>
                          ) : null}
                        </Box>
                        <Button
                          size="small"
                          onClick={() => handleRestore(item.id)}
                          disabled={restore.isPending}
                          aria-label={`Restore ${item.name}`}
                        >
                          Restore
                        </Button>
                      </Stack>
                    </ListItem>
                  ))}
                </List>
              </AccordionDetails>
            </Accordion>
          ) : null}
        </>
      )}
    </Stack>
  );
}

export function ItemsView() {
  const state = useStorageState();

  if (state.status === 'loading') {
    return <LoadingItems />;
  }

  if (state.status === 'error') {
    return <Alert severity="error">{state.message}</Alert>;
  }

  return <ItemsContent />;
}
