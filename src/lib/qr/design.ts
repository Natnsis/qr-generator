import type { Silhouette } from './silhouette';

/** The complete description of a QR code's look. Everything here is plain JSON. */

export type Stop = { color: string; at: number };
export type Paint = {
	kind: 'solid' | 'linear' | 'radial';
	color: string;
	stops: Stop[];
	angle: number;
};

export const MODULE_SHAPES = [
	'square',
	'fluid',
	'dot',
	'diamond',
	'leaf',
	'star',
	'bars-v',
	'bars-h'
] as const;
export const RING_SHAPES = ['rounded', 'leaf', 'drop', 'dots'] as const;
export const PUPIL_SHAPES = ['rounded', 'leaf', 'diamond', 'star', 'dots'] as const;

/** The four colours a theme defines. Any colour in a design may link to one, as '@ink'. */
export type Palette = { paper: string; ink: string; accent: string; tint: string };
export const DEFAULT_PALETTE: Palette = {
	paper: '#ffffff',
	ink: '#000000',
	accent: '#000000',
	tint: '#e5e5e5'
};
export const TOKENS = ['paper', 'ink', 'accent', 'tint'] as const;

export type Design = {
	palette: Palette;
	code: { level: 'auto' | 'L' | 'M' | 'Q' | 'H'; version: number; mask: number };
	body: {
		shape: (typeof MODULE_SHAPES)[number];
		size: number;
		roundness: number;
		variation: number;
		paint: Paint;
	};
	eyes: {
		ring: (typeof RING_SHAPES)[number];
		ringRoundness: number;
		pupil: (typeof PUPIL_SHAPES)[number];
		pupilRoundness: number;
		customColor: boolean;
		ringColor: string;
		pupilColor: string;
	};
	silhouette: {
		shape: Silhouette;
		/** Clear space between the code and the decorative pattern around it. */
		gap: number;
		fill: boolean;
		border: number;
		borderColor: string;
	};
	background: {
		transparent: boolean;
		paint: Paint;
		radius: number;
		margin: number;
		image: string;
		ratio: number;
		fit: 'cover' | 'contain';
		zoom: number;
		panX: number;
		panY: number;
		opacity: number;
		blur: number;
		gray: boolean;
		/** Width of the background-coloured outline that lifts the code off a picture. */
		halo: number;
	};
	logo: {
		kind: 'none' | 'image' | 'icon' | 'text';
		src: string;
		ratio: number;
		icon: string;
		text: string;
		ink: string;
		size: number;
		x: number;
		y: number;
		box: 'square' | 'image';
		roundness: number;
		fit: 'contain' | 'cover';
		zoom: number;
		panX: number;
		panY: number;
		rotate: number;
		plate: boolean;
		plateColor: string;
		padding: number;
		border: number;
		borderColor: string;
		clear: boolean;
		gap: number;
		opacity: number;
		gray: boolean;
		shadow: number;
	};
	frame: {
		style: 'none' | 'solid' | 'outline' | 'plain';
		text: string;
		position: 'bottom' | 'top';
		font: 'sans' | 'serif' | 'mono' | 'round';
		bold: boolean;
		textSize: number;
		spacing: number;
		textColor: string;
		color: string;
		thickness: number;
		radius: number;
	};
};

const solid = (color: string, second: string): Paint => ({
	kind: 'solid',
	color,
	stops: [
		{ color, at: 0 },
		{ color: second, at: 100 }
	],
	angle: 45
});

export function defaultDesign(): Design {
	return {
		palette: { ...DEFAULT_PALETTE },
		code: { level: 'auto', version: 0, mask: -1 },
		body: {
			shape: 'fluid',
			size: 1,
			roundness: 0.8,
			variation: 0,
			paint: solid('@ink', '@accent')
		},
		eyes: {
			ring: 'rounded',
			ringRoundness: 0.5,
			pupil: 'rounded',
			pupilRoundness: 0.5,
			customColor: true,
			ringColor: '@ink',
			pupilColor: '@accent'
		},
		silhouette: { shape: 'square', gap: 2, fill: true, border: 0, borderColor: '@ink' },
		background: {
			transparent: false,
			paint: solid('@paper', '@tint'),
			radius: 0,
			margin: 4,
			image: '',
			ratio: 1,
			fit: 'cover',
			zoom: 1,
			panX: 0,
			panY: 0,
			opacity: 0.55,
			blur: 0,
			gray: false,
			halo: 0.5
		},
		logo: {
			kind: 'none',
			src: '',
			ratio: 1,
			icon: 'link',
			text: 'Hi',
			ink: '@ink',
			size: 0.24,
			x: 0,
			y: 0,
			box: 'square',
			roundness: 0.3,
			fit: 'contain',
			zoom: 1,
			panX: 0,
			panY: 0,
			rotate: 0,
			plate: true,
			plateColor: '@paper',
			padding: 0.08,
			border: 0,
			borderColor: '@ink',
			clear: true,
			gap: 0.5,
			opacity: 1,
			gray: false,
			shadow: 0
		},
		frame: {
			style: 'none',
			text: 'Scan me',
			position: 'bottom',
			font: 'sans',
			bold: true,
			textSize: 3.5,
			spacing: 0,
			textColor: '@paper',
			color: '@ink',
			thickness: 1.5,
			radius: 3
		}
	};
}

export type DeepPartial<T> = T extends unknown[]
	? T
	: T extends object
		? { [K in keyof T]?: DeepPartial<T[K]> }
		: T;

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Copies `patch` over `base`, ignoring unknown keys and values of the wrong type,
 * so designs from older versions or hand-edited files always load.
 */
export function merge<T>(base: T, patch: unknown): T {
	if (Array.isArray(base)) {
		if (!Array.isArray(patch) || patch.length < 2) return base;
		const template: unknown = base[0];
		return patch.slice(0, 5).map((item: unknown) => merge(template, item)) as T;
	}
	if (isRecord(base)) {
		if (!isRecord(patch)) return base;
		return Object.fromEntries(
			Object.entries(base).map(([k, v]) => [k, Object.hasOwn(patch, k) ? merge(v, patch[k]) : v])
		) as T;
	}
	if (typeof base !== typeof patch) return base;
	if (typeof patch === 'number' && !Number.isFinite(patch)) return base;
	return patch as T;
}

/** Replaces palette links such as '@ink' with the palette's actual colours. */
export function resolveColors(design: Design): Design {
	const colour = (key: string) => key === 'color' || key === 'ink' || key.endsWith('Color');
	const walk = (value: unknown, key = ''): unknown => {
		if (typeof value === 'string') {
			if (!colour(key) || value[0] !== '@') return value;
			return design.palette[value.slice(1) as keyof Palette] ?? '#000000';
		}
		if (Array.isArray(value)) return value.map((v) => walk(v));
		if (isRecord(value))
			return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]));
		return value;
	};
	return { ...(walk(design) as Design), palette: design.palette };
}
