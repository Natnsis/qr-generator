import { expect, test } from '@playwright/test';

// Layout changes land at once, so positions can be measured.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const DOT = Buffer.from(
	'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><circle cx="40" cy="40" r="40" fill="#c22"/></svg>'
);

test('make, restyle, undo and download a code', async ({ page }) => {
	await page.goto('/');
	// The scan result only appears once the page is interactive.
	await expect(page.getByText('Scans well')).toBeVisible();

	await page.getByLabel('Web address').fill('example.org/menu');
	await expect(
		page.getByRole('img', { name: 'QR code for https://example.org/menu' })
	).toBeVisible();

	await page.getByRole('button', { name: 'Image', exact: true }).click();
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: 'Upload' }).click();
	await (await chooser).setFiles({ name: 'dot.svg', mimeType: 'image/svg+xml', buffer: DOT });
	const logo = page.locator('[data-logo]');
	await expect(logo).toBeVisible();

	const before = (await logo.boundingBox())!;
	await page.mouse.move(before.x + 20, before.y + 20);
	await page.mouse.down();
	await page.mouse.move(before.x + 80, before.y + 20, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await logo.boundingBox())!.x).toBeGreaterThan(before.x + 50);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect
		.poll(async () => Math.round((await logo.boundingBox())!.x))
		.toBe(Math.round(before.x));

	await page.getByRole('button', { name: 'Download', exact: true }).click();
	const file = page.waitForEvent('download');
	await page.locator('#panel').getByRole('button', { name: 'Download', exact: true }).click();
	expect((await file).suggestedFilename()).toBe('qr-code.png');

	await page.reload();
	await expect(logo).toBeVisible();
});

test('a design that cannot scan offers a repair that works', async ({ page }) => {
	await page.goto('/');
	// The scan result only appears once the page is interactive.
	await expect(page.getByText('Scans well')).toBeVisible();
	await page.getByRole('button', { name: 'Image', exact: true }).click();
	await page.getByText('Icon', { exact: true }).click();
	await page.getByLabel('Size, exact value').fill('50');
	await page.getByLabel('Size, exact value').press('Enter');
	await page.getByRole('button', { name: 'Fix it' }).click();
	await expect(page.getByText(/^Fixed:/)).toBeVisible({ timeout: 20_000 });
	await expect(page.getByText('Scans well')).toBeVisible();
});

test('a shared link opens the same design', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.goto('/');
	// The scan result only appears once the page is interactive.
	await expect(page.getByText('Scans well')).toBeVisible();
	await page.getByLabel('Web address').fill('shared.example');
	await page.getByRole('button', { name: 'More', exact: true }).click();
	await page.getByRole('button', { name: 'Copy edit link' }).click();
	await expect(page.getByText(/^Link copied/)).toBeVisible();
	const link = await page.evaluate(() => navigator.clipboard.readText());
	const other = await context.newPage();
	await other.goto(link);
	await expect(other.getByLabel('Web address')).toHaveValue('shared.example');
	await expect(other).toHaveURL('/');
});
