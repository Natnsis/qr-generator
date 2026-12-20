import { describe, expect, it } from 'vitest';
import { CONTENT, defaultContent, payloadOf } from './content';
import { defaultDesign, merge } from './design';
import { scan } from './export';
import { TEMPLATES, THEMES, applyTemplate } from './presets';
import { repair } from './repair';
import { render } from './render';
import { SILHOUETTES } from './silhouette';

const LINK = 'https://example.com/summer-menu?table=12';

describe('templates', () => {
	for (const { name, patch } of TEMPLATES) {
		it(`${name} scans in every theme, with and without an icon`, async () => {
			const broken: string[] = [];
			for (const theme of THEMES) {
				for (const kind of ['none', 'icon'] as const) {
					const base = merge(defaultDesign(), { palette: theme.palette, logo: { kind } });
					const result = await scan(render(LINK, applyTemplate(base, patch)), LINK);
					if (result !== 'good') broken.push(`${theme.name}/${kind}: ${result}`);
				}
			}
			expect(broken).toEqual([]);
		}, 60_000);
	}
});

describe('outlines', () => {
	for (const shape of SILHOUETTES) {
		it(`${shape} scans with a short and a long message`, async () => {
			for (const text of ['https://a.co', 'A longer message. '.repeat(14)]) {
				const design = merge(defaultDesign(), { silhouette: { shape, border: 1 } });
				expect(await scan(render(text, design), text)).not.toBe('fail');
			}
		}, 30_000);
	}
});

function stripes(): string {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 200;
	const ctx = canvas.getContext('2d')!;
	for (let i = 0; i < 40; i++) {
		ctx.fillStyle = i % 2 ? '#111' : '#ddd';
		ctx.fillRect(0, i * 5, 200, 5);
	}
	return canvas.toDataURL();
}

describe('repair', () => {
	const cases = {
		'a huge centre image': { logo: { kind: 'icon', size: 0.55 } },
		'weak contrast': { palette: { paper: '#ffffff', ink: '#e4e4ea', accent: '#eeeeee' } },
		'a busy background image': { background: { image: stripes(), opacity: 1, halo: 0 } },
		'an image over a corner': { logo: { kind: 'icon', size: 0.3, x: -0.4, y: -0.4 } }
	};
	for (const [name, patch] of Object.entries(cases)) {
		it(`rescues ${name}`, async () => {
			const bad = merge(defaultDesign(), patch);
			expect(await scan(render(LINK, bad), LINK)).not.toBe('good');
			const fixed = await repair(LINK, bad);
			expect(fixed?.scan).toBe('good');
			expect(await scan(render(LINK, fixed!.design), LINK)).toBe('good');
		}, 30_000);
	}
});

describe('content', () => {
	const build = (type: keyof typeof CONTENT, values: Record<string, string>) => {
		const c = defaultContent();
		c.type = type;
		Object.assign(c.values[type], values);
		return payloadOf(c);
	};
	it('adds https only when a link has no scheme', () => {
		expect(build('url', { url: 'example.com' })).toBe('https://example.com');
		expect(build('url', { url: 'localhost:3000/a' })).toBe('https://localhost:3000/a');
		expect(build('url', { url: 'mailto:a@b.co' })).toBe('mailto:a@b.co');
	});
	it('escapes Wi-Fi names and passwords', () => {
		expect(build('wifi', { ssid: 'Cafe; "up"', password: 'a:b\\c' })).toBe(
			'WIFI:T:WPA;S:Cafe\\; \\"up\\";P:a\\:b\\\\c;;'
		);
	});
	it('is empty until the required fields are filled', () => {
		for (const type of ['wifi', 'contact', 'email', 'event', 'place', 'crypto'] as const)
			expect(build(type, {})).toBe('');
	});
	it('reads back text in other scripts', async () => {
		const text = 'ሰላም ልዑል 👋 héllo';
		expect(await scan(render(text, defaultDesign()), text)).toBe('good');
	});
});

describe('safety', () => {
	it('never lets design text become markup', () => {
		const design = merge(defaultDesign(), {
			palette: { ink: '"/><script>x</script>' },
			frame: { style: 'solid', text: '<script>alert(1)</script>' },
			background: { image: 'data:image/png,"><script>' }
		});
		expect(render('x', design).svg).not.toContain('<script');
	});
});
