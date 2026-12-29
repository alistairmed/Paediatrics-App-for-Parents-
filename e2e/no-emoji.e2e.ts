import { test, expect } from '@playwright/test';
import { openWithChild } from './helpers';

const EMOJI = /\p{Extended_Pictographic}/u;

test.use({ viewport: { width: 375, height: 667 } });

test('Buttons and chips in the Sick Day Log, vaccines, profile and activity log have no emoji', async ({ page }) => {
  for (const view of ['acutelogs', 'vaccines', 'profile', 'governance']) {
    await openWithChild(page, view);
    await page.waitForTimeout(300);
    const withEmoji = await page.evaluate((src) => {
      const re = new RegExp(src, 'u');
      return Array.from(document.querySelectorAll('main button, main [role=tab]'))
        .map(el => (el.textContent || '').trim())
        .filter(t => re.test(t));
    }, EMOJI.source);
    expect(withEmoji, view).toEqual([]);
  }
});

test('Menus, the home screen and the child switcher use icons, not emoji', async ({ page }) => {
  await openWithChild(page, 'dashboard');
  await page.getByRole('button', { name: 'More sections' }).click();
  await page.waitForTimeout(300);
  const withEmoji = await page.evaluate((src) => {
    const re = new RegExp(src, 'u');
    return Array.from(document.querySelectorAll('main, nav, header, [role=dialog]'))
      .flatMap(el => Array.from(el.querySelectorAll('button, h2, h3, span, p')))
      .map(el => (el.textContent || '').trim())
      .filter(t => re.test(t));
  }, EMOJI.source);
  expect(withEmoji).toEqual([]);
  // Every menu item shows a drawn icon.
  const items = page.getByRole('dialog', { name: 'All sections' }).locator('section button');
  const count = await items.count();
  expect(count).toBeGreaterThan(20);
  for (let i = 0; i < count; i++) await expect(items.nth(i).locator('svg[data-icon]')).toHaveCount(1);
});

test('Home screen cards are real buttons a keyboard can reach', async ({ page }) => {
  await openWithChild(page, 'dashboard');
  for (const name of [/Open health records/, /Milestones/, /Red Book/, /Parenting Hub/]) {
    await expect(page.getByRole('main').getByRole('button', { name })).toBeVisible();
  }
});

test('Other screens show icons, not emoji', async ({ page }) => {
  const views = ['parenting', 'stories', 'bonding', 'milestones', 'redbook', 'sickday', 'screening',
    'appointments', 'profile', 'handover', 'governance', 'ethics', 'vaccines', 'setup'];
  for (const view of views) {
    await openWithChild(page, view);
    await page.waitForTimeout(300);
    const text = await page.locator('main').innerText();
    expect(text.match(new RegExp(EMOJI.source, 'gu')), view).toBeNull();
  }
});
