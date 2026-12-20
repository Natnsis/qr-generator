import { readFile } from 'node:fs/promises';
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

test('a transparent background reaches the file', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByText('Scans well')).toBeVisible();
	await page.getByRole('button', { name: 'Download', exact: true }).click();
	const corner = async () => {
		const file = page.waitForEvent('download');
		await page.locator('#panel').getByRole('button', { name: 'Download', exact: true }).click();
		const png = (await readFile(await (await file).path())).toString('base64');
		return page.evaluate(async (data) => {
			const image = new Image();
			image.src = `data:image/png;base64,${data}`;
			await image.decode();
			const canvas = document.createElement('canvas');
			const ctx = canvas.getContext('2d')!;
			ctx.drawImage(image, 0, 0);
			return ctx.getImageData(5, 5, 1, 1).data[3];
		}, png);
	};
	expect(await corner()).toBe(255);
	await page.getByRole('switch', { name: 'Transparent background' }).check();
	expect(await corner()).toBe(0);
	await expect(page.getByText('Scans well')).toBeVisible();
});

test('one slider or a whole panel can go back to its defaults', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByText('Scans well')).toBeVisible();
	await page.getByRole('button', { name: 'Image', exact: true }).click();
	await page.getByText('Icon', { exact: true }).click();
	const size = page.getByLabel('Size, exact value');
	const across = page.getByLabel('Across, exact value', { exact: true });
	const reset = page.getByRole('button', { name: 'Reset Size', exact: true });
	await expect(reset).toBeHidden();
	for (const [field, value] of [
		[size, '30'],
		[across, '10']
	] as const) {
		await field.fill(value);
		await field.press('Enter');
	}
	await reset.click();
	await expect(size).toHaveValue('24');
	await expect(across).toHaveValue('10');
	await expect(reset).toBeHidden();
	await page.getByRole('button', { name: 'Reset Centre image to defaults' }).click();
	await expect(across).toHaveValue('0');
	await expect(page.locator('[data-logo]')).toBeVisible();
});

test('resetting templates restores the form and keeps colours and the image', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByText('Scans well')).toBeVisible();
	const code = page.getByRole('img', { name: /^QR code for/ }).locator('svg');
	await page.getByRole('button', { name: 'Colours', exact: true }).click();
	await page.getByRole('button', { name: 'Harbour' }).click();
	await page.getByRole('button', { name: 'Image', exact: true }).click();
	await page.getByText('Icon', { exact: true }).click();
	await expect(page.locator('[data-logo]')).toBeVisible();
	const original = await code.innerHTML();

	await page.getByRole('button', { name: 'Templates', exact: true }).click();
	for (const name of ['Side mark', 'Heart']) await page.getByRole('button', { name }).click();
	await expect.poll(() => code.innerHTML()).not.toBe(original);
	await page.getByRole('button', { name: 'Reset Templates to defaults' }).click();
	await expect.poll(() => code.innerHTML()).toBe(original);
});

test('resetting colours returns to the black and white Default theme', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByText('Scans well')).toBeVisible();
	const code = page.getByRole('img', { name: /^QR code for/ }).locator('svg');
	await page.getByRole('button', { name: 'Colours', exact: true }).click();
	const standard = page.getByRole('button', { name: /^Default/ });
	await expect(standard).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Paprika' }).click();
	await expect(standard).toHaveAttribute('aria-pressed', 'false');
	await page.getByRole('button', { name: 'Reset Colours to defaults' }).click();
	await expect(standard).toHaveAttribute('aria-pressed', 'true');
	const fills = new Set((await code.innerHTML()).match(/#[0-9a-f]{6}/g));
	expect([...fills].sort()).toEqual(['#000000', '#ffffff']);
});
