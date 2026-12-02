import { expect, test } from '@playwright/test';

test('앱을 열면 PaletteKit 제목이 보인다', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('PaletteKit');
  await expect(page.getByRole('heading', { level: 1, name: 'PaletteKit' })).toBeVisible();
});
