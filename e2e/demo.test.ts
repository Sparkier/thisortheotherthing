import { expect, test } from '@playwright/test';

test('home page has expected h1', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('h1')).toBeVisible();
	await expect(page.locator('h1')).toHaveText('This or That');
});

test('poll creation and voting flow', async ({ page }) => {
    await page.goto('/');
    await page.fill('input[name="option_a"]', 'Pizza');
    await page.fill('input[name="option_b"]', 'Burgers');

    // In SvelteKit progressive enhancement, submit might not be full navigation,
    // wait for URL manually after click.
    await page.click('button[type="submit"]');
    await page.waitForURL('**/12345678-1234-1234-1234-123456789012');

    await expect(page.locator('h1')).toHaveText('Cast your vote');

    await page.click('button', { hasText: 'Pizza' });

    await expect(page.locator('h1')).toHaveText('The results are in', { timeout: 10000 });
});
