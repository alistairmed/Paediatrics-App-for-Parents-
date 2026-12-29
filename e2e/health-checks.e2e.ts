import { test, expect } from '@playwright/test';
import { openWithChild } from './helpers';

test('red book health checks follow the Queensland schedule and a ticked check stays ticked', async ({ page }) => {
  await openWithChild(page, 'redbook');
  await expect(page.getByRole('heading', { name: 'Health checks' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '2½ to 3½ years Health Check' })).toBeVisible();
  // The child in the helpers was born on 15 Sep 2025.
  await expect(page.getByText('Due about 15 Jan 2026')).toBeVisible();

  await page.getByRole('button', { name: 'Mark the 4 months check as done' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Mark the 4 months check as not done' })).toBeVisible();
});

test('health check reminders are only offered in the phone app', async ({ page }) => {
  await openWithChild(page, 'redbook');
  await expect(page.getByRole('heading', { name: 'Health checks' })).toBeVisible();
  await expect(page.getByText('Remind me on this phone when a health check is due')).toHaveCount(0);
});
