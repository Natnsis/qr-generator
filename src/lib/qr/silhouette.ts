export const SILHOUETTES = [
	'square',
	'circle',
	'hexagon',
	'diamond',
	'heart',
	'flower',
	'seal',
	'shield',
	'drop'
] as const;
export type Silhouette = (typeof SILHOUETTES)[number];
type Point = [number, number];

const around = (steps: number, f: (t: number) => Point): Point[] =>
	Array.from({ length: steps }, (_, i) => f((i / steps) * Math.PI * 2));
const polar = (steps: number, r: (t: number) => number) =>
	around(steps, (t) => [r(t) * Math.sin(t), -r(t) * Math.cos(t)]);

/** Outlines as dense polygons, so drawing and hit-testing share one definition. */
const SHAPES: Record<Exclude<Silhouette, 'square'>, Point[]> = {
	circle: polar(180, () => 1),
	// Superellipse-like softening keeps the corners from looking cut.
	hexagon: polar(240, (t) => {
		const a = ((t + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6;
		return Math.min(Math.cos(Math.PI / 6) / Math.cos(a), 0.965);
	}),
	diamond: around(240, (t) => {
		const p = (v: number) => Math.sign(v) * Math.abs(v) ** 1.6;
		return [p(Math.sin(t)), p(-Math.cos(t))];
	}),
	heart: around(240, (t) => [
		Math.sin(t) ** 3,
		-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16
	]),
	flower: polar(360, (t) => 0.88 + 0.12 * Math.cos(8 * t)),
	seal: polar(480, (t) => 0.965 + 0.035 * Math.cos(24 * t)),
	shield: around(240, (t) => {
		const [x, y] = [Math.sin(t), -Math.cos(t)];
		const p = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
		return y < 0 ? [p(x, 0.35), p(y, 0.35) * 0.85] : [p(x, 0.75), y * 1.25];
	}),
	drop: around(240, (t) => {
		const y = -Math.cos(t);
		return y > 0 ? [Math.sin(t), y] : [Math.sin(t) * (1 + y * 0.45), y * 1.35];
	})
};

function contains(points: Point[], x: number, y: number): boolean {
	let inside = false;
	for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
		const [xi, yi] = points[i];
		const [xj, yj] = points[j];
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

/** Finds the biggest centred square that fits, trying different heights for lopsided shapes. */
function bestSquare(points: Point[]): { half: number; cy: number } {
	const fits = (cy: number, half: number) => {
		for (let i = 0; i <= 16; i++) {
			const e = -half + (i / 8) * half;
			if (
				!contains(points, e, cy - half) ||
				!contains(points, e, cy + half) ||
				!contains(points, -half, cy + e) ||
				!contains(points, half, cy + e)
			)
				return false;
		}
		return true;
	};
	let best = { half: 0, cy: 0 };
	for (let cy = -0.4; cy <= 0.4; cy += 0.02) {
		let [lo, hi] = [0, 1.2];
		for (let k = 0; k < 14; k++) {
			const mid = (lo + hi) / 2;
			if (fits(cy, mid)) lo = mid;
			else hi = mid;
		}
		if (lo > best.half + 1e-3) best = { half: lo, cy };
	}
	return best;
}

const squares = new Map<string, { half: number; cy: number }>();

export type Outline = {
	width: number;
	height: number;
	/** Centre of the code inside the outline's own box. */
	cx: number;
	cy: number;
	path: (x: number, y: number) => string;
	contains: (x: number, y: number) => boolean;
};

/** Scales a shape until a centred square of `side` fits inside it. */
export function outline(shape: Exclude<Silhouette, 'square'>, side: number): Outline {
	const points = SHAPES[shape] ?? SHAPES.circle;
	let square = squares.get(shape);
	if (!square) squares.set(shape, (square = bestSquare(points)));
	const scale = side / 2 / square.half;
	const xs = points.map((p) => p[0] * scale);
	const ys = points.map((p) => p[1] * scale);
	const left = Math.min(...xs);
	const top = Math.min(...ys);
	const local = points.map((_, i): Point => [xs[i] - left, ys[i] - top]);
	return {
		width: Math.max(...xs) - left,
		height: Math.max(...ys) - top,
		cx: -left,
		cy: square.cy * scale - top,
		path: (x, y) =>
			local
				.map(([px, py], i) => `${i ? 'L' : 'M'}${(px + x).toFixed(2)} ${(py + y).toFixed(2)}`)
				.join('') + 'Z',
		contains: (x, y) => contains(local, x, y)
	};
}
