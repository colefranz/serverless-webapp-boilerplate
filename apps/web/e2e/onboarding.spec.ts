import { expect, test } from '@playwright/test';
import {
  ACCOUNT_KEY,
  ONBOARDING_DONE_KEY,
  ONBOARDING_SESSION_KEY,
} from '../src/core/identity/identity';
import { seedUser } from './support';

test('completes onboarding from the landing CTA and opens the app', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Get started' }).click();

  await expect(page).toHaveURL(/\/onboarding\/?$/);
  await expect(
    page.getByRole('heading', {
      name: 'Keep Local-first items one tap away',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByText('Step 1 of 3')).toBeVisible();

  await page.getByRole('button', { name: 'Continue in browser' }).click();

  await expect(
    page.getByRole('heading', {
      name: 'What should we call you?',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();

  const nameInput = page.getByRole('textbox', { name: 'Name', exact: true });
  const continueButton = page.getByRole('button', {
    name: 'Continue',
    exact: true,
  });
  await expect(continueButton).toBeDisabled();
  await nameInput.fill('   ');
  await expect(continueButton).toBeDisabled();
  await nameInput.fill('Sam');
  await continueButton.click();

  await expect(
    page.getByRole('heading', { name: "You're all set", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Step 2 of 2')).toBeVisible();

  await page.getByRole('button', { name: 'Open app' }).click();

  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible();

  const stored = await page.evaluate(
    ({ accountKey, doneKey, sessionKey }) => ({
      account: localStorage.getItem(accountKey),
      done: localStorage.getItem(doneKey),
      session: localStorage.getItem(sessionKey),
    }),
    {
      accountKey: ACCOUNT_KEY,
      doneKey: ONBOARDING_DONE_KEY,
      sessionKey: ONBOARDING_SESSION_KEY,
    },
  );
  expect(stored.account).toBe('Sam');
  expect(stored.done).not.toBeNull();
  expect(stored.session).toBeNull();
});

test('resumes the account step after a reload', async ({ page }) => {
  await page.goto('./onboarding/');
  await page.getByRole('button', { name: 'Continue in browser' }).click();

  await expect(
    page.getByRole('heading', {
      name: 'What should we call you?',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate((key) => localStorage.getItem(key), ONBOARDING_SESSION_KEY),
    )
    .toContain('account');

  await page.reload();

  await expect(
    page.getByRole('heading', {
      name: 'What should we call you?',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
});

test('skips the account step when an account already exists', async ({
  page,
}) => {
  await seedUser(page);
  await page.goto('./onboarding/');

  await expect(page.getByText('Step 1 of 2')).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Keep Local-first items one tap away',
      level: 1,
    }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Continue in browser' }).click();

  await expect(page.getByText('Step 2 of 2')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: "You're all set", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'Name', exact: true }),
  ).toHaveCount(0);
});

test('redirects completed onboarding to the home page', async ({ page }) => {
  await seedUser(page);
  await page.evaluate(
    (key) => localStorage.setItem(key, new Date().toISOString()),
    ONBOARDING_DONE_KEY,
  );

  await page.goto('./onboarding/');

  await expect(page).toHaveURL(/\/home\/?$/);
  await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible();
});

test('restarts for a stale finish session without an account', async ({
  page,
}) => {
  await page.goto('./');
  await page.evaluate(
    ({ key, stepId }) => localStorage.setItem(key, JSON.stringify({ stepId })),
    { key: ONBOARDING_SESSION_KEY, stepId: 'finish' },
  );

  await page.goto('./onboarding/');

  await expect(
    page.getByRole('heading', {
      name: 'Keep Local-first items one tap away',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open app' })).toHaveCount(0);
});

test('recovers to the account step after a cross-tab sign-out', async ({
  page,
}) => {
  await seedUser(page);
  await page.goto('./onboarding/');

  await expect(page.getByText('Step 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Continue in browser' }).click();
  await expect(page.getByText('Step 2 of 2')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: "You're all set", level: 1 }),
  ).toBeVisible();

  const otherPage = await page.context().newPage();
  await otherPage.goto('./home/');
  await otherPage.evaluate((key) => localStorage.removeItem(key), ACCOUNT_KEY);
  await otherPage.close();

  await expect(
    page.getByRole('heading', {
      name: 'What should we call you?',
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
});
