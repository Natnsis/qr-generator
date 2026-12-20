import {
	DEFAULT_PALETTE,
	MODULE_SHAPES,
	PUPIL_SHAPES,
	RING_SHAPES,
	defaultDesign,
	merge
} from './design';
import { SILHOUETTES } from './silhouette';
import type { DeepPartial, Design, Paint, Palette } from './design';

/* Themes hold colour only and templates hold form only, so any pair can be combined. */

const theme = (name: string, paper: string, ink: string, accent: string, tint: string) => ({
	name,
	palette: { paper, ink, accent, tint } satisfies Palette
});

export const THEMES = [
	{ name: 'Default', palette: DEFAULT_PALETTE },
	theme('Night ink', '#ffffff', '#1b1440', '#d8434a', '#e6e4f2'),
	theme('Newsprint', '#ffffff', '#171717', '#5c5c5c', '#ededed'),
	theme('Matcha', '#f4f9ee', '#24361f', '#4b7a34', '#d8eac6'),
	theme('Harbour', '#f1f7fc', '#10304f', '#1c6bb0', '#cfe4f5'),
	theme('Beetroot', '#fff3f6', '#4a0f2c', '#b01e5b', '#f9d3e0'),
	theme('Paprika', '#fff6f0', '#4b1808', '#bd3f12', '#ffd9c4'),
	theme('Taxi', '#ffd93b', '#1d1a10', '#6e4a00', '#fff0a8'),
	theme('Lagoon', '#eafaf6', '#073f3c', '#0b7a6c', '#bfeadf'),
	theme('Plum', '#f9f3fb', '#3a1647', '#86329d', '#ead5f0'),
	theme('Slate', '#f5f6f8', '#232b38', '#4d5c74', '#dde2ea'),
	theme('Midnight', '#141a33', '#f2ecd2', '#ffc857', '#2a3360'),
	theme('Pine night', '#10291f', '#e6f5dc', '#9bdc7c', '#1f4636')
];

export type TemplatePatch = DeepPartial<
	Pick<Design, 'body' | 'eyes' | 'silhouette' | 'background' | 'logo' | 'frame'>
>;

const flat = (color: string): Partial<Paint> => ({ kind: 'solid', color });
const fade = (kind: 'linear' | 'radial', a: string, b: string, angle = 45): Partial<Paint> => ({
	kind,
	angle,
	stops: [
		{ color: a, at: 0 },
		{ color: b, at: 100 }
	]
});

export const TEMPLATES: { name: string; patch: TemplatePatch }[] = [
	{ name: 'Flow', patch: {} },
	{
		name: 'Classic',
		patch: {
			body: { shape: 'square', roundness: 0 },
			eyes: { ringRoundness: 0, pupilRoundness: 0, pupilColor: '@ink' }
		}
	},
	{
		name: 'Dots',
		patch: {
			body: { shape: 'dot', size: 0.88 },
			eyes: { ringRoundness: 1, pupilRoundness: 1 },
			background: { radius: 0.12 }
		}
	},
	{
		name: 'Sticker',
		patch: {
			body: { roundness: 1 },
			frame: { style: 'solid', color: '@ink', textColor: '@paper' }
		}
	},
	{
		name: 'Coin',
		patch: {
			body: { shape: 'dot', size: 0.92 },
			eyes: { ringRoundness: 1, pupilRoundness: 1 },
			silhouette: { shape: 'circle', border: 0.8 },
			logo: { roundness: 1 }
		}
	},
	{
		name: 'Heart',
		patch: {
			body: { roundness: 1, paint: flat('@accent') },
			eyes: { ringRoundness: 0.8, pupilRoundness: 1, ringColor: '@accent', pupilColor: '@ink' },
			silhouette: { shape: 'heart' }
		}
	},
	{
		name: 'Rain',
		patch: {
			body: {
				shape: 'bars-v',
				size: 0.72,
				roundness: 1,
				paint: fade('linear', '@ink', '@accent', 90)
			},
			eyes: { ringRoundness: 0.7, pupilRoundness: 1 }
		}
	},
	{
		name: 'Petal',
		patch: {
			body: { shape: 'leaf', size: 0.96, roundness: 1, paint: flat('@accent') },
			eyes: { ring: 'leaf', ringRoundness: 0.8, pupil: 'leaf', pupilRoundness: 0.9 }
		}
	},
	{
		name: 'Ticket',
		patch: {
			body: { shape: 'bars-h', size: 0.8, roundness: 0.4 },
			eyes: { ringRoundness: 0.2, pupilRoundness: 0.2 },
			frame: {
				style: 'outline',
				font: 'mono',
				spacing: 0.08,
				thickness: 0.7,
				radius: 1.5,
				color: '@ink',
				textColor: '@ink'
			}
		}
	},
	{
		name: 'Hive',
		patch: {
			body: { shape: 'diamond', size: 1 },
			eyes: { ringRoundness: 0.4, pupilRoundness: 0.3 },
			silhouette: { shape: 'hexagon', border: 1, borderColor: '@accent' }
		}
	},
	{
		name: 'Side mark',
		patch: {
			body: { shape: 'square', size: 0.92, roundness: 0.6 },
			eyes: { ringRoundness: 0.4, pupilRoundness: 0.4 },
			logo: { x: 0.39, y: 0, size: 0.2, roundness: 0.4 }
		}
	},
	{
		name: 'Seal',
		patch: {
			body: { roundness: 1 },
			eyes: { ringRoundness: 1, pupilRoundness: 1 },
			silhouette: { shape: 'seal', border: 1.2, borderColor: '@accent' },
			logo: { roundness: 1 }
		}
	},
	{
		name: 'Crest',
		patch: {
			body: { shape: 'bars-v', size: 0.8, roundness: 1 },
			eyes: { ringRoundness: 0.5, pupilRoundness: 0.5 },
			silhouette: { shape: 'shield', border: 0.8 }
		}
	},
	{
		name: 'Daisy',
		patch: {
			body: { shape: 'dot', size: 1, variation: 0.25, paint: fade('radial', '@accent', '@ink') },
			eyes: { ringRoundness: 1, pupilRoundness: 1 },
			silhouette: { shape: 'flower', border: 0.8, borderColor: '@accent' }
		}
	},
	{
		name: 'Confetti',
		patch: {
			body: { shape: 'dot', size: 1, variation: 0.2 }
		}
	},
	{
		name: 'Bloom',
		patch: {
			body: { roundness: 1, paint: fade('radial', '@accent', '@ink') },
			eyes: { ring: 'drop', ringRoundness: 0.8, pupilRoundness: 0.7, ringColor: '@ink' }
		}
	},
	{
		name: 'Stars',
		patch: {
			body: { shape: 'star', size: 1 },
			eyes: { ringRoundness: 0.6, pupil: 'star' },
			background: { radius: 0.14 }
		}
	},
	{
		name: 'Poster',
		patch: {
			body: { shape: 'square', size: 0.9, roundness: 0.3 },
			eyes: { ringRoundness: 0.3, pupilRoundness: 0.3, ringColor: '@accent' },
			frame: {
				style: 'solid',
				position: 'top',
				color: '@accent',
				textColor: '@paper',
				radius: 0,
				textSize: 4
			}
		}
	},
	{
		name: 'Gems',
		patch: {
			body: { shape: 'diamond', size: 1 },
			eyes: { ringRoundness: 0.35, pupilRoundness: 0.3 }
		}
	}
];

/** Changes the form of a design. Its palette, pictures and code settings stay. */
export function applyTemplate(current: Design, patch: TemplatePatch): Design {
	const next = merge(defaultDesign(), { ...patch, logo: undefined });
	const { image, ratio, fit, zoom, panX, panY, opacity, blur, gray, halo } = current.background;
	return {
		...next,
		palette: current.palette,
		code: current.code,
		logo: merge(current.logo, patch.logo),
		background: {
			...next.background,
			...{ image, ratio, fit, zoom, panX, panY, opacity, blur, gray, halo }
		},
		frame: { ...next.frame, text: current.frame.text }
	};
}

export function shuffle(current: Design): Design {
	const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
	const between = (lo: number, hi: number) =>
		Math.round((lo + Math.random() * (hi - lo)) * 20) / 20;
	const next = applyTemplate(current, {
		body: {
			shape: pick(MODULE_SHAPES),
			size: between(0.85, 1),
			roundness: between(0, 1),
			variation: Math.random() < 0.25 ? between(0.1, 0.4) : 0
		},
		eyes: {
			ring: pick(RING_SHAPES),
			ringRoundness: between(0, 1),
			pupil: pick(PUPIL_SHAPES),
			pupilRoundness: between(0, 1),
			ringColor: pick(['@ink', '@accent']),
			pupilColor: pick(['@ink', '@accent'])
		},
		silhouette: { shape: pick(SILHOUETTES), border: pick([0, 0, 0.8]) }
	});
	return { ...next, palette: { ...pick(THEMES).palette }, frame: current.frame };
}
