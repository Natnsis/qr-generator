import QRCode from 'qrcode';
import type { Design, Paint } from './design';
import { iconSvg } from './icons';

export type LogoBox = { x: number; y: number; w: number; h: number };
export type Rendered = {
	svg: string;
	width: number;
	height: number;
	/** Modules per side, and where the first one sits, in viewBox units. */
	count: number;
	originX: number;
	originY: number;
	version: number;
	level: string;
	logo: LogoBox | null;
	/** Share of the data area hidden by the centre image, 0 to 1. */
	hidden: number;
};

const n = (v: number) => String(Math.round(v * 1000) / 1000);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const esc = (s: string) =>
	s
		.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
		.replace(/[\u0000-\u0008\u000b-\u001f]/g, '');
const hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#000000');

/* ---------- path helpers ---------- */

type Radii = [number, number, number, number]; // tl, tr, br, bl

export function roundRect(x: number, y: number, w: number, h: number, r: number | Radii): string {
	const max = Math.min(w, h) / 2;
	const [a, b, c, d] = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => clamp(v, 0, max));
	const arc = (q: number, dx: number, dy: number) =>
		q ? `a${n(q)} ${n(q)} 0 0 1 ${n(dx)} ${n(dy)}` : '';
	return (
		`M${n(x + a)} ${n(y)}H${n(x + w - b)}${arc(b, b, b)}` +
		`V${n(y + h - c)}${arc(c, -c, c)}H${n(x + d)}${arc(d, -d, -d)}` +
		`V${n(y + a)}${arc(a, a, -a)}Z`
	);
}

function polygon(points: [number, number][]): string {
	return points.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('') + 'Z';
}

const diamond = (cx: number, cy: number, r: number) =>
	polygon([
		[cx, cy - r],
		[cx + r, cy],
		[cx, cy + r],
		[cx - r, cy]
	]);

function star(cx: number, cy: number, r: number): string {
	return polygon(
		Array.from({ length: 10 }, (_, i) => {
			const radius = i % 2 ? r * 0.55 : r;
			const t = (i * Math.PI) / 5 - Math.PI / 2;
			return [cx + radius * Math.cos(t), cy + radius * Math.sin(t)];
		})
	);
}

/** Stable pseudo-random value per module, so shapes do not flicker while editing. */
const noise = (x: number, y: number) => {
	const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return v - Math.floor(v);
};

/* ---------- body ---------- */

export function bodyPath(
	dark: (x: number, y: number) => boolean,
	cols: number,
	rows: number,
	body: Pick<Design['body'], 'shape' | 'size' | 'roundness' | 'variation'>
): string {
	const { shape } = body;
	const round = clamp(body.roundness, 0, 1);
	const baseSize = clamp(body.size, 0.3, 1);
	const out: string[] = [];

	if (shape === 'bars-v' || shape === 'bars-h') {
		const vertical = shape === 'bars-v';
		const [outer, inner] = vertical ? [cols, rows] : [rows, cols];
		const at = (o: number, i: number) => (vertical ? dark(o, i) : dark(i, o));
		const inset = (1 - baseSize) / 2;
		for (let o = 0; o < outer; o++) {
			for (let i = 0; i < inner; i++) {
				if (!at(o, i)) continue;
				const start = i;
				while (i + 1 < inner && at(o, i + 1)) i++;
				const long = i - start + 1 - inset * 2;
				const r = (baseSize / 2) * round;
				out.push(
					vertical
						? roundRect(o + inset, start + inset, baseSize, long, r)
						: roundRect(start + inset, o + inset, long, baseSize, r)
				);
			}
		}
		return out.join('');
	}

	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < cols; x++) {
			if (!dark(x, y)) continue;
			if (shape === 'fluid') {
				const r = round / 2;
				const [t, e, b, w] = [dark(x, y - 1), dark(x + 1, y), dark(x, y + 1), dark(x - 1, y)];
				out.push(
					roundRect(x, y, 1, 1, [t || w ? 0 : r, t || e ? 0 : r, b || e ? 0 : r, b || w ? 0 : r])
				);
				continue;
			}
			const size = baseSize * (1 - clamp(body.variation, 0, 1) * 0.55 * noise(x, y));
			const [cx, cy, half] = [x + 0.5, y + 0.5, size / 2];
			if (shape === 'dot') out.push(roundRect(cx - half, cy - half, size, size, half));
			else if (shape === 'diamond') out.push(diamond(cx, cy, half * 1.2));
			else if (shape === 'star') out.push(star(cx, cy, half * 1.2));
			else if (shape === 'leaf')
				out.push(roundRect(cx - half, cy - half, size, size, [half * round, 0, half * round, 0]));
			else out.push(roundRect(cx - half, cy - half, size, size, half * round));
		}
	}
	return out.join('');
}

/* ---------- eyes (the three corner markers) ---------- */

/** `corner` is the index of the radius that points at the middle of the code. */
function directional(shape: string, r: number, corner: number): Radii {
	const radii: Radii = [r, r, r, r];
	if (shape === 'drop') radii[corner] = 0;
	if (shape === 'leaf') {
		radii[(corner + 1) % 4] = 0;
		radii[(corner + 3) % 4] = 0;
	}
	return radii;
}

export function ringPath(
	x: number,
	y: number,
	eyes: Pick<Design['eyes'], 'ring' | 'ringRoundness'>,
	corner: number
): string {
	if (eyes.ring === 'dots') {
		let d = '';
		for (let i = 0; i < 7; i++)
			for (let j = 0; j < 7; j++)
				if (i % 6 === 0 || j % 6 === 0)
					d += roundRect(x + i + 0.04, y + j + 0.04, 0.92, 0.92, 0.46);
		return d;
	}
	const r = 3.5 * clamp(eyes.ringRoundness, 0, 1);
	const outer = directional(eyes.ring, r, corner);
	const inner = outer.map((v) => Math.max(0, v - 1)) as Radii;
	return roundRect(x, y, 7, 7, outer) + roundRect(x + 1, y + 1, 5, 5, inner);
}

export function pupilPath(
	x: number,
	y: number,
	eyes: Pick<Design['eyes'], 'pupil' | 'pupilRoundness'>,
	corner: number
): string {
	const [cx, cy] = [x + 3.5, y + 3.5];
	if (eyes.pupil === 'diamond') return diamond(cx, cy, 2.05);
	if (eyes.pupil === 'star') return star(cx, cy, 2.1);
	if (eyes.pupil === 'dots') {
		let d = '';
		for (let i = 2; i < 5; i++)
			for (let j = 2; j < 5; j++) d += roundRect(x + i + 0.02, y + j + 0.02, 0.96, 0.96, 0.48);
		return d;
	}
	const r = 1.5 * clamp(eyes.pupilRoundness, 0, 1);
	return roundRect(x + 2, y + 2, 3, 3, directional(eyes.pupil, r, corner));
}

/* ---------- paint ---------- */

function paintDef(p: Paint, id: string, x: number, y: number, w: number, h: number) {
	if (p.kind === 'solid') return { def: '', fill: hex(p.color) };
	const stops = [...p.stops]
		.sort((a, b) => a.at - b.at)
		.map((s) => `<stop offset="${n(clamp(s.at, 0, 100))}%" stop-color="${hex(s.color)}"/>`)
		.join('');
	const [cx, cy] = [x + w / 2, y + h / 2];
	if (p.kind === 'radial') {
		const r = Math.hypot(w, h) / 2;
		return {
			def: `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}">${stops}</radialGradient>`,
			fill: `url(#${id})`
		};
	}
	const t = (p.angle * Math.PI) / 180;
	const [dx, dy] = [Math.cos(t), Math.sin(t)];
	const reach = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
	return {
		def:
			`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(cx - dx * reach)}" y1="${n(cy - dy * reach)}"` +
			` x2="${n(cx + dx * reach)}" y2="${n(cy + dy * reach)}">${stops}</linearGradient>`,
		fill: `url(#${id})`
	};
}

/* ---------- centre image ---------- */

function boxFor(logo: Design['logo'], count: number, origin: [number, number]): LogoBox | null {
	if (logo.kind === 'none' || (logo.kind === 'image' && !logo.src)) return null;
	if (logo.kind === 'text' && !logo.text.trim()) return null;
	const side = count * clamp(logo.size, 0.05, 0.6);
	let [w, h] = [side, side];
	if (logo.box === 'image' && logo.kind === 'image') {
		const ratio = clamp(logo.ratio || 1, 0.25, 4);
		// Keep the area constant so switching the shape does not change how much is hidden.
		w = side * Math.sqrt(ratio);
		h = side / Math.sqrt(ratio);
	}
	const cx = origin[0] + count * (0.5 + clamp(logo.x, -0.5, 0.5));
	const cy = origin[1] + count * (0.5 + clamp(logo.y, -0.5, 0.5));
	return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** Distance from a point to a rounded rectangle; negative inside. */
function distance(px: number, py: number, box: LogoBox, r: number): number {
	const qx = Math.abs(px - box.x - box.w / 2) - box.w / 2 + r;
	const qy = Math.abs(py - box.y - box.h / 2) - box.h / 2 + r;
	return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function logoMarkup(logo: Design['logo'], box: LogoBox, id: string) {
	const short = Math.min(box.w, box.h);
	const r = (short / 2) * clamp(logo.roundness, 0, 1);
	const pad = short * clamp(logo.padding, 0, 0.45);
	const inner = { x: box.x + pad, y: box.y + pad, w: box.w - pad * 2, h: box.h - pad * 2 };
	const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
	const defs: string[] = [
		`<clipPath id="${id}c"><path d="${roundRect(inner.x, inner.y, inner.w, inner.h, Math.max(0, r - pad))}"/></clipPath>`
	];
	const out: string[] = [];

	if (logo.shadow > 0) {
		defs.push(
			`<filter id="${id}s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="${n(logo.shadow * 0.3)}" stdDeviation="${n(logo.shadow * 0.5)}" flood-opacity="0.4"/></filter>`
		);
	}
	if (logo.plate) {
		out.push(
			`<path d="${roundRect(box.x, box.y, box.w, box.h, r)}" fill="${hex(logo.plateColor)}"/>`
		);
	}

	const zoom = clamp(logo.zoom, 0.2, 5);
	const w = inner.w * zoom;
	const h = inner.h * zoom;
	const ix = cx - w / 2 + clamp(logo.panX, -1, 1) * inner.w;
	const iy = cy - h / 2 + clamp(logo.panY, -1, 1) * inner.h;
	let content: string;
	if (logo.kind === 'text') {
		const text = logo.text.trim().slice(0, 12);
		const size = Math.min(h * 0.8, (w / Math.max(1, [...text].length)) * 1.55);
		content = `<text x="${n(ix + w / 2)}" y="${n(iy + h / 2)}" dy="0.35em" text-anchor="middle" font-family="${FONTS.sans}" font-weight="700" font-size="${n(size)}" fill="${hex(logo.ink)}">${esc(text)}</text>`;
	} else {
		const href = logo.kind === 'icon' ? iconSvg(logo.icon, hex(logo.ink)) : logo.src;
		const safe = href.startsWith('data:image/') ? esc(href) : '';
		const fit = logo.fit === 'cover' ? 'slice' : 'meet';
		content = `<image href="${safe}" x="${n(ix)}" y="${n(iy)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="xMidYMid ${fit}"${logo.gray ? ` filter="url(#${id}g)"` : ''}/>`;
	}
	if (logo.gray)
		defs.push(`<filter id="${id}g"><feColorMatrix type="saturate" values="0"/></filter>`);
	out.push(
		`<g clip-path="url(#${id}c)"><g transform="rotate(${n(logo.rotate)} ${n(cx)} ${n(cy)})">${content}</g></g>`
	);
	if (logo.border > 0) {
		const b = Math.min(logo.border, short / 4);
		out.push(
			`<path d="${roundRect(box.x + b / 2, box.y + b / 2, box.w - b, box.h - b, Math.max(0, r - b / 2))}" fill="none" stroke="${hex(logo.borderColor)}" stroke-width="${n(b)}"/>`
		);
	}
	return {
		defs: defs.join(''),
		body: `<g opacity="${n(clamp(logo.opacity, 0, 1))}"${logo.shadow > 0 ? ` filter="url(#${id}s)"` : ''}>${out.join('')}</g>`
	};
}

/* ---------- everything together ---------- */

export const FONTS = {
	sans: 'Helvetica Neue, Helvetica, Arial, sans-serif',
	serif: 'Georgia, Times New Roman, serif',
	mono: 'Menlo, Consolas, Courier New, monospace',
	round: 'Arial Rounded MT Bold, Nunito, Varela Round, sans-serif'
} as const;

export function render(payload: string, design: Design, id = 'qr'): Rendered {
	const { code, body, eyes, background, logo, frame } = design;
	const level = code.level === 'auto' ? (logo.kind === 'none' ? 'M' : 'H') : code.level;
	const create = (version?: number) =>
		QRCode.create(payload, {
			errorCorrectionLevel: level,
			version,
			maskPattern: code.mask >= 0 && code.mask < 8 ? (Math.round(code.mask) as 0) : undefined
		});
	let qr = create();
	// A chosen version is a minimum: fall back to the smallest that fits the content.
	const wanted = clamp(Math.round(code.version), 0, 40);
	if (wanted > qr.version) qr = create(wanted);

	const count = qr.modules.size;
	const data = qr.modules.data;
	const margin = clamp(background.margin, 0, 12);
	const inside = count + margin * 2;

	const framed = frame.style !== 'none';
	const edge = framed && frame.style !== 'plain' ? clamp(frame.thickness, 0.2, 8) : 0;
	const label = framed ? frame.text.trim() : '';
	const band = label ? clamp(frame.textSize, 1, 10) * 1.9 : 0;
	const solid = frame.style === 'solid';
	const width = inside + edge * 2;
	const height = inside + edge * 2 + band;
	const top = frame.position === 'top' ? band : 0;
	const codeX = edge;
	const codeY = edge + top;
	const ox = codeX + margin;
	const oy = codeY + margin;

	const box = boxFor(logo, count, [ox, oy]);
	const boxRadius = box ? (Math.min(box.w, box.h) / 2) * clamp(logo.roundness, 0, 1) : 0;

	const inEye = (x: number, y: number) =>
		(x < 7 && y < 7) || (x >= count - 7 && y < 7) || (x < 7 && y >= count - 7);
	const covered = (x: number, y: number) =>
		!!box && distance(ox + x + 0.5, oy + y + 0.5, box, boxRadius) < clamp(logo.gap, 0, 3);
	let hiddenCount = 0;
	for (let y = 0; y < count; y++)
		for (let x = 0; x < count; x++) if (!inEye(x, y) && covered(x, y)) hiddenCount++;

	const dark = (x: number, y: number) =>
		x >= 0 &&
		y >= 0 &&
		x < count &&
		y < count &&
		!!data[y * count + x] &&
		!inEye(x, y) &&
		!(logo.clear && covered(x, y));

	const defs: string[] = [];
	const layers: string[] = [];

	// Inner panel: behind the code, plus behind the label when the frame is not filled.
	const innerH = solid || !framed ? inside : inside + band;
	const innerY = solid ? codeY : edge;
	const outerR = framed ? clamp(frame.radius, 0, inside / 2) : 0;
	const innerR = framed
		? Math.max(0, outerR - edge)
		: (inside / 2) * clamp(background.radius, 0, 1);
	const panel = roundRect(edge, innerY, inside, innerH, innerR);
	if (!background.transparent) {
		const bg = paintDef(background.paint, `${id}b`, edge, innerY, inside, innerH);
		defs.push(bg.def);
		layers.push(`<path d="${panel}" fill="${bg.fill}"/>`);
	}
	if (edge) {
		layers.push(
			`<path fill-rule="evenodd" fill="${hex(frame.color)}" d="${roundRect(0, 0, width, height, outerR)}${panel}"/>`
		);
	}
	if (label) {
		const size = Math.min(
			clamp(frame.textSize, 1, 10),
			(inside * 0.94) /
				([...label].length * ((frame.font === 'mono' ? 0.62 : 0.56) + Math.max(0, frame.spacing)))
		);
		const bandY = frame.position === 'top' ? edge : edge + inside;
		// Filled frames already have an edge of colour next to the label, so nudge into it.
		const nudge = solid ? (frame.position === 'top' ? -edge / 3 : edge / 3) : 0;
		layers.push(
			`<text x="${n(width / 2)}" y="${n(bandY + band / 2 + nudge)}" dy="0.35em" text-anchor="middle" font-family="${FONTS[frame.font] ?? FONTS.sans}" font-weight="${frame.bold ? 700 : 400}" font-size="${n(size)}" letter-spacing="${n(frame.spacing * size)}" fill="${hex(frame.textColor)}">${esc(label)}</text>`
		);
	}

	const ink = paintDef(body.paint, `${id}i`, 0, 0, count, count);
	defs.push(ink.def);
	const corners: [number, number, number][] = [
		[0, 0, 2],
		[count - 7, 0, 3],
		[0, count - 7, 1]
	];
	const rings = corners.map(([x, y, c]) => ringPath(x, y, eyes, c)).join('');
	const pupils = corners.map(([x, y, c]) => pupilPath(x, y, eyes, c)).join('');
	layers.push(
		`<g transform="translate(${n(ox)} ${n(oy)})">` +
			`<path d="${bodyPath(dark, count, count, body)}" fill="${ink.fill}"/>` +
			`<path fill-rule="evenodd" d="${rings}" fill="${eyes.customColor ? hex(eyes.ringColor) : ink.fill}"/>` +
			`<path d="${pupils}" fill="${eyes.customColor ? hex(eyes.pupilColor) : ink.fill}"/></g>`
	);

	if (box) {
		const mark = logoMarkup(logo, box, `${id}l`);
		defs.push(mark.defs);
		layers.push(mark.body);
	}

	return {
		svg:
			`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}">` +
			`<defs>${defs.join('')}</defs>${layers.join('')}</svg>`,
		width,
		height,
		count,
		originX: ox,
		originY: oy,
		version: qr.version,
		level,
		logo: box,
		hidden: hiddenCount / (count * count - 147)
	};
}
