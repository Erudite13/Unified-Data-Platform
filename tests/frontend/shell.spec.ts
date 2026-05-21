import { test, expect } from '@playwright/test';
test('shell renders platform navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Unified Data Platform')).toBeVisible();
  await expect(page.getByText('Dataset Explorer')).toBeVisible();
});
