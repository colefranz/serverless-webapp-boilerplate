import type { Page } from '@playwright/test';
import { ACCOUNT_KEY } from '../src/core/identity/identity';

export const TEST_USER = 'E2E User';

export async function seedUser(page: Page, name = TEST_USER): Promise<void> {
  await page.goto('./');
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key: ACCOUNT_KEY,
    value: name,
  });
}

export async function openAsUser(
  page: Page,
  path = './home/',
  name = TEST_USER,
): Promise<void> {
  await seedUser(page, name);
  await page.goto(path);
}
