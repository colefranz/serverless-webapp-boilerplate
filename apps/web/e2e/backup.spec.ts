import { expect, test } from '@playwright/test';
import { openAsUser } from './support';

const restoreSnapshot = {
  version: 1,
  exportedAt: '2020-01-01T00:00:00.000Z',
  items: [
    {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Imported item',
      notes: '',
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z',
      deletedAt: null,
    },
  ],
};

test('exports a backup and restores it after local changes', async ({
  page,
}) => {
  await openAsUser(page);
  const activeItems = page.getByRole('list', { name: 'Active items' });
  const archivedItems = page.getByRole('list', { name: 'Archived items' });

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Keep me');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(
    activeItems.getByRole('heading', { name: 'Keep me', level: 3 }),
  ).toBeVisible();

  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Archived');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(
    activeItems.getByRole('heading', { name: 'Archived', level: 3 }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Delete Archived' }).click();
  await expect(
    activeItems.getByRole('heading', { name: 'Archived', level: 3 }),
  ).toHaveCount(0);

  await page
    .getByRole('switch', { name: 'Expand archived items by default' })
    .check();
  await expect(
    archivedItems.getByRole('heading', { name: 'Archived', level: 3 }),
  ).toBeVisible();

  await page.goto('./account/');
  const exportButton = page.getByRole('button', { name: 'Export backup' });
  await expect(exportButton).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await exportButton.click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(
    'local-first-boilerplate-snapshot.json',
  );
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();
  if (!backupPath) {
    throw new Error('Expected a downloaded backup path');
  }

  await page.goto('./home/');
  await page.getByRole('button', { name: 'Edit Keep me' }).click();
  await page
    .getByRole('textbox', { name: 'Edit name', exact: true })
    .fill('Changed');
  await page.getByRole('button', { name: 'Save Keep me' }).click();
  await expect(
    activeItems.getByRole('heading', { name: 'Changed', level: 3 }),
  ).toBeVisible();

  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Extra');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(
    activeItems.getByRole('heading', { name: 'Extra', level: 3 }),
  ).toBeVisible();

  await page.goto('./account/');
  const importInput = page.getByLabel('Import backup file');
  const dialog = page.getByRole('dialog');

  await importInput.setInputFiles(backupPath);
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: 'Restore snapshot?' }),
  ).toBeVisible();
  await expect(dialog.getByText('1 active and 1 archived')).toBeVisible();
  await expect(dialog.getByText('Updated: 1')).toBeVisible();
  await expect(dialog.getByText('Unchanged: 1')).toBeVisible();
  await expect(dialog.getByText('Removed: 1')).toBeVisible();

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('./home/');
  await expect(
    activeItems.getByRole('heading', { name: 'Changed', level: 3 }),
  ).toBeVisible();
  await expect(
    activeItems.getByRole('heading', { name: 'Extra', level: 3 }),
  ).toBeVisible();
  await expect(
    activeItems.getByRole('heading', { name: 'Keep me', level: 3 }),
  ).toHaveCount(0);

  await page.goto('./account/');
  await importInput.setInputFiles(backupPath);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Replace data' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('./home/');
  await expect(
    activeItems.getByRole('heading', { name: 'Keep me', level: 3 }),
  ).toBeVisible();
  await expect(
    activeItems.getByRole('heading', { name: 'Changed', level: 3 }),
  ).toHaveCount(0);
  await expect(
    activeItems.getByRole('heading', { name: 'Extra', level: 3 }),
  ).toHaveCount(0);
  await expect(
    archivedItems.getByRole('heading', { name: 'Archived', level: 3 }),
  ).toBeVisible();

  await page.reload();
  await expect(
    activeItems.getByRole('heading', { name: 'Keep me', level: 3 }),
  ).toBeVisible();
  await expect(
    activeItems.getByRole('heading', { name: 'Changed', level: 3 }),
  ).toHaveCount(0);
  await expect(
    archivedItems.getByRole('heading', { name: 'Archived', level: 3 }),
  ).toBeVisible();
});

test('copies and restores a transfer code through the clipboard', async ({
  page,
  context,
}) => {
  await openAsUser(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(page.url()).origin,
  });

  const nameInput = page.getByRole('textbox', { name: 'Name', exact: true });
  const activeItems = page.getByRole('list', { name: 'Active items' });
  await nameInput.fill('Copied item');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(
    activeItems.getByRole('heading', { name: 'Copied item', level: 3 }),
  ).toBeVisible();

  await page.goto('./account/');
  const codeField = page.getByRole('textbox', { name: 'Transfer code' });
  const restoreCodeButton = page.getByRole('button', { name: 'Restore code' });
  const pasteButton = page.getByRole('button', {
    name: 'Paste from clipboard',
  });
  const copyButton = page.getByRole('button', { name: 'Copy transfer code' });
  await expect(restoreCodeButton).toBeDisabled();
  await codeField.fill('   ');
  await expect(restoreCodeButton).toBeDisabled();
  await codeField.fill('');

  await copyButton.click();
  await expect(
    page.getByText(
      'Transfer code copied to the clipboard. Device settings are not included.',
    ),
  ).toBeVisible();
  const clipboardCode = await page.evaluate(() =>
    navigator.clipboard.readText(),
  );
  expect(clipboardCode.startsWith('lfb1.')).toBe(true);

  await page.goto('./home/');
  await nameInput.fill('Local extra');
  await page.getByRole('button', { name: 'Add item' }).click();
  await expect(
    activeItems.getByRole('heading', { name: 'Local extra', level: 3 }),
  ).toBeVisible();

  await page.goto('./account/');
  await pasteButton.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: 'Restore snapshot?' }),
  ).toBeVisible();
  await expect(dialog.getByText('1 active and 0 archived')).toBeVisible();
  await dialog.getByRole('button', { name: 'Replace data' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Transfer code restored.')).toBeVisible();

  await page.goto('./home/');
  await expect(
    activeItems.getByRole('heading', { name: 'Copied item', level: 3 }),
  ).toBeVisible();
  await expect(
    activeItems.getByRole('heading', { name: 'Local extra', level: 3 }),
  ).toHaveCount(0);
});

test('reports friendly errors for invalid backup files without opening the dialog', async ({
  page,
}) => {
  await openAsUser(page, './account/');
  await expect(
    page.getByRole('button', { name: 'Export backup' }),
  ).toBeVisible();
  const importInput = page.getByLabel('Import backup file');

  await importInput.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ not valid json'),
  });
  await expect(page.getByText('This file is not valid JSON.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await importInput.setInputFiles({
    name: 'wrong-shape.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 999 })),
  });
  await expect(
    page.getByText('This is not a valid local-first boilerplate snapshot.'),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('disables transfer controls while a backup import is staging', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const originalText = File.prototype.text;
    const gate = {
      hold: false,
      started: false,
      release: null as (() => void) | null,
    };
    (window as unknown as { __backupReadGate: typeof gate }).__backupReadGate =
      gate;
    File.prototype.text = function (this: File) {
      if (!gate.hold) {
        return originalText.call(this);
      }
      gate.started = true;
      return new Promise<string>((resolve, reject) => {
        gate.release = () => {
          originalText.call(this).then(resolve, reject);
        };
      });
    };
  });
  await openAsUser(page, './account/');

  const exportButton = page.getByRole('button', { name: 'Export backup' });
  const importButton = page.getByRole('button', { name: 'Import backup' });
  const copyButton = page.getByRole('button', { name: 'Copy transfer code' });
  const pasteButton = page.getByRole('button', {
    name: 'Paste from clipboard',
  });
  const restoreCodeButton = page.getByRole('button', { name: 'Restore code' });
  const codeField = page.getByRole('textbox', { name: 'Transfer code' });

  await expect(copyButton).toBeVisible();
  await codeField.fill('lfb1.pending');
  await expect(restoreCodeButton).toBeEnabled();

  await page.evaluate(() => {
    (
      window as unknown as { __backupReadGate: { hold: boolean } }
    ).__backupReadGate.hold = true;
  });
  await page.getByLabel('Import backup file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(restoreSnapshot)),
  });
  await page.waitForFunction(() => {
    return (window as unknown as { __backupReadGate: { started: boolean } })
      .__backupReadGate.started;
  });

  await expect(exportButton).toBeDisabled();
  await expect(importButton).toBeDisabled();
  await expect(copyButton).toBeDisabled();
  await expect(pasteButton).toBeDisabled();
  await expect(restoreCodeButton).toBeDisabled();
  await expect(codeField).toBeDisabled();

  await page.evaluate(() => {
    const gate = (
      window as unknown as {
        __backupReadGate: { release: (() => void) | null };
      }
    ).__backupReadGate;
    gate.release?.();
  });

  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveCount(1);
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: 'Restore snapshot?' }),
  ).toBeVisible();
  await expect(dialog.getByText('Backup file')).toBeVisible();
  await expect(dialog.getByText('1 active and 0 archived')).toBeVisible();

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(exportButton).toBeEnabled();
  await expect(copyButton).toBeEnabled();
  await expect(codeField).toBeEnabled();
  await expect(restoreCodeButton).toBeEnabled();
});
