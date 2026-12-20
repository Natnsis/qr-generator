import type { Design } from './design';
import { scan, type Scan } from './export';
import { render } from './render';

const luminance = (hex: string) => {
	const [r, g, b] = [1, 3, 5]
		.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
		.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Moves a colour towards black or white. */
const push = (hex: string, towards: number, by: number) =>
	'#' +
	[1, 3, 5]
		.map((i) => {
			const v = parseInt(hex.slice(i, i + 2), 16);
			return Math.round(v + (towards - v) * by)
				.toString(16)
				.padStart(2, '0');
		})
		.join('');

export const isInverted = ({ palette }: Design) =>
	luminance(palette.paper) < luminance(palette.ink);

type Step = { says: string; run: (d: Design) => boolean };

/** Ordered from changes nobody notices to changes they might. Each returns false when not needed. */
const STEPS: Step[] = [
	{
		says: 'raised error correction',
		run: (d) => d.code.level !== 'H' && !!(d.code.level = 'H')
	},
	{
		says: 'added clear space around the code',
		run: (d) => {
			if (d.background.margin >= 3 && d.silhouette.gap >= 2.5) return false;
			d.background.margin = Math.max(3, d.background.margin);
			d.silhouette.gap = Math.max(2.5, d.silhouette.gap);
			return true;
		}
	},
	{
		says: 'cleared the pattern behind the centre image',
		run: (d) => d.logo.kind !== 'none' && !d.logo.clear && (d.logo.clear = true)
	},
	{
		says: 'faded the background image',
		run: (d) => {
			if (!d.background.image || (d.background.opacity <= 0.4 && d.background.halo >= 0.6))
				return false;
			d.background.opacity = Math.min(0.4, d.background.opacity);
			d.background.halo = Math.max(0.6, d.background.halo);
			return true;
		}
	},
	{
		says: 'made the pattern fuller',
		run: (d) => {
			if (d.body.size >= 0.85 && d.body.variation <= 0.2) return false;
			d.body.size = Math.max(0.85, d.body.size);
			d.body.variation = Math.min(0.2, d.body.variation);
			return true;
		}
	},
	{
		says: 'strengthened the contrast',
		run: (d) => {
			const p = d.palette;
			const dark = isInverted(d) ? 255 : 0;
			p.ink = push(p.ink, dark, 0.5);
			p.accent = push(p.accent, dark, 0.45);
			p.paper = push(p.paper, 255 - dark, 0.6);
			return true;
		}
	},
	...[0.24, 0.18, 0.13].map((size) => ({
		says: 'made the centre image smaller',
		run: (d: Design) => d.logo.kind !== 'none' && d.logo.size > size && !!(d.logo.size = size)
	})),
	{
		says: 'moved the image to the centre',
		run: (d) => {
			if (d.logo.kind === 'none' || (!d.logo.x && !d.logo.y)) return false;
			d.logo.x = d.logo.y = 0;
			return true;
		}
	},
	{
		says: 'hid the background image',
		run: (d) =>
			!!d.background.image && d.background.opacity > 0.15 && !!(d.background.opacity = 0.15)
	},
	{
		says: 'linked every colour to dark on light',
		run: (d) => {
			d.palette = { ...d.palette, paper: '#ffffff', ink: '#161616' };
			d.body.paint.kind = 'solid';
			d.body.paint.color = '@ink';
			d.eyes.ringColor = d.eyes.pupilColor = '@ink';
			d.background.paint.kind = 'solid';
			d.background.paint.color = '@paper';
			return true;
		}
	},
	{
		says: 'switched to plain shapes',
		run: (d) => {
			d.body.shape = 'square';
			d.body.size = 1;
			d.body.variation = 0;
			d.eyes.ring = d.eyes.pupil = 'rounded';
			return true;
		}
	}
];

/**
 * Changes as little as possible until the code reads back, keeping only steps that were
 * tried on the way. Returns null when even the last resort fails.
 */
export async function repair(
	payload: string,
	design: Design
): Promise<{ design: Design; did: string[]; scan: Scan } | null> {
	const test = async (d: Design) => {
		try {
			return await scan(render(payload, d), payload);
		} catch {
			return 'fail';
		}
	};

	// First look for a single change that is enough by itself.
	for (const step of STEPS.slice(0, -2)) {
		const copy = structuredClone(design);
		if (step.run(copy) && (await test(copy)) === 'good')
			return { design: copy, did: [step.says], scan: 'good' };
	}
	const next = structuredClone(design);
	const did: string[] = [];
	let partial: { design: Design; did: string[]; scan: Scan } | null = null;
	for (const step of STEPS) {
		if (!step.run(next)) continue;
		if (!did.includes(step.says)) did.push(step.says);
		const result = await test(next);
		if (result === 'good') return { design: next, did, scan: result };
		if (result === 'fragile')
			partial ??= { design: structuredClone(next), did: [...did], scan: result };
	}
	return partial;
}
