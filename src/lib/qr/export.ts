import jsQR from 'jsqr';
import { strToU8, zipSync } from 'fflate';
import type { Design } from './design';
import { render, type Rendered } from './render';

export const FORMATS = ['png', 'svg', 'jpg', 'webp', 'pdf'] as const;
export type Format = (typeof FORMATS)[number];

const MIME = {
	png: 'image/png',
	jpg: 'image/jpeg',
	webp: 'image/webp',
	svg: 'image/svg+xml',
	pdf: 'application/pdf'
} as const;

type Shape = Pick<Rendered, 'svg' | 'width' | 'height'>;

const sized = (r: Shape, w: number, h: number) =>
	r.svg.replace('<svg ', `<svg width="${w}" height="${h}" `);

/** Draws the code to a canvas `px` wide. A `matte` fills in behind transparent areas. */
export async function rasterise(r: Shape, px: number, matte?: string): Promise<HTMLCanvasElement> {
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(px);
	canvas.height = Math.round((px * r.height) / r.width);
	const url = URL.createObjectURL(
		new Blob([sized(r, canvas.width, canvas.height)], { type: MIME.svg })
	);
	try {
		const image = new Image();
		image.src = url;
		await image.decode();
		const ctx = canvas.getContext('2d', { willReadFrequently: px < 800 });
		if (!ctx) throw new Error('Canvas is not available');
		if (matte) {
			ctx.fillStyle = matte;
			ctx.fillRect(0, 0, canvas.width, canvas.height);
		}
		ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
		return canvas;
	} finally {
		URL.revokeObjectURL(url);
	}
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
	new Promise<Blob>((resolve, reject) =>
		canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), type, 0.95)
	);

/** A one-page PDF holding a single JPEG, `mm` wide. */
function pdf(jpeg: Uint8Array, w: number, h: number, mm: number): Blob {
	const pageW = (mm / 25.4) * 72;
	const pageH = (pageW * h) / w;
	const size = `${pageW.toFixed(2)} ${pageH.toFixed(2)}`;
	const draw = `q ${pageW.toFixed(2)} 0 0 ${pageH.toFixed(2)} 0 0 cm /I Do Q`;
	const objects: (string | Uint8Array)[][] = [
		['<</Type/Catalog/Pages 2 0 R>>'],
		['<</Type/Pages/Kids[3 0 R]/Count 1>>'],
		[
			`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${size}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`
		],
		[
			`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>\nstream\n`,
			jpeg,
			'\nendstream'
		],
		[`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`]
	];
	const chunks: Uint8Array[] = [];
	let length = 0;
	const push = (part: string | Uint8Array) => {
		const bytes = typeof part === 'string' ? strToU8(part, true) : part;
		chunks.push(bytes);
		length += bytes.length;
	};
	push('%PDF-1.4\n');
	const offsets = objects.map((parts, i) => {
		const offset = length;
		push(`${i + 1} 0 obj\n`);
		parts.forEach(push);
		push('\nendobj\n');
		return offset;
	});
	const xref = length;
	push(
		`xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}` +
			`trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`
	);
	return new Blob(chunks as BlobPart[], { type: MIME.pdf });
}

export async function toFile(r: Shape, format: Format, px: number, mm: number): Promise<Blob> {
	if (format === 'svg') {
		return new Blob([sized(r, px, Math.round((px * r.height) / r.width))], { type: MIME.svg });
	}
	const opaque = format === 'jpg' || format === 'pdf';
	const canvas = await rasterise(r, px, opaque ? '#ffffff' : undefined);
	const blob = await toBlob(canvas, format === 'pdf' ? MIME.jpg : MIME[format]);
	if (format !== 'pdf') return blob;
	return pdf(new Uint8Array(await blob.arrayBuffer()), canvas.width, canvas.height, mm);
}

export const fileName = (name: string) =>
	name
		.trim()
		.replace(/^[a-z]+:\/\//i, '')
		.replace(/[^\p{L}\p{N}._-]+/gu, '-')
		.replace(/^[-.]+|[-.]+$/g, '')
		.slice(0, 60) || 'qr-code';

export async function zipAll(
	payloads: string[],
	design: Design,
	format: Format,
	px: number,
	mm: number
): Promise<Blob> {
	const files: Record<string, Uint8Array> = {};
	for (const [i, payload] of payloads.entries()) {
		const blob = await toFile(render(payload, design), format, px, mm);
		files[`${String(i + 1).padStart(3, '0')}-${fileName(payload)}.${format}`] = new Uint8Array(
			await blob.arrayBuffer()
		);
	}
	return new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' });
}

export function save(blob: Blob, name: string) {
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export type Scan = 'good' | 'fragile' | 'fail';

/** Reads the finished picture back with a real decoder, at a comfortable and a small size. */
const PIXELS_PER_MODULE = [10.3, 5.2];

export async function scan(r: Shape, payload: string): Promise<Scan> {
	let reads = 0;
	for (const pitch of PIXELS_PER_MODULE) {
		const canvas = await rasterise(r, r.width * pitch, '#ffffff');
		const ctx = canvas.getContext('2d');
		if (!ctx) continue;
		const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
		const found = jsQR(data, canvas.width, canvas.height);
		if (found && new TextDecoder().decode(new Uint8Array(found.binaryData)) === payload) reads++;
	}
	return reads === 2 ? 'good' : reads === 1 ? 'fragile' : 'fail';
}
