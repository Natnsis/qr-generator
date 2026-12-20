import { strFromU8, strToU8, deflateSync, inflateSync } from 'fflate';
import { CONTENT, defaultContent, payloadOf, type Content } from './qr/content';
import { defaultDesign, merge, type Design } from './qr/design';
import { FORMATS, fileName, rasterise, save, toFile, type Format, type Scan } from './qr/export';
import { loadPicture } from './qr/images';
import { applyTemplate, shuffle } from './qr/presets';
import { repair } from './qr/repair';
import { render, type Rendered } from './qr/render';

export type Panel =
	| 'content'
	| 'templates'
	| 'color'
	| 'shape'
	| 'image'
	| 'backdrop'
	| 'frame'
	| 'more'
	| 'download';

type Snapshot = { content: Content; design: Design };
type Saved = { id: string; name: string; design: Design };
type Output = { format: Format; px: number; mm: number; name: string };

const WORK = 'qr.work';
const SAVED = 'qr.saved';
const OUTPUT = 'qr.output';

function revive(raw: unknown): Snapshot {
	const data = (raw ?? {}) as Partial<Snapshot>;
	const content = merge(defaultContent(), data.content);
	if (!Object.hasOwn(CONTENT, content.type)) content.type = 'url';
	return { content, design: merge(defaultDesign(), data.design) };
}

function readStore(key: string): unknown {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null');
	} catch {
		return null;
	}
}

class Editor {
	content = $state(defaultContent());
	design = $state(defaultDesign());
	panel = $state<Panel | null>(null);
	shapeTab = $state<'pattern' | 'corners' | 'outline'>('pattern');
	camera = $state(false);
	output = $state<Output>({ format: 'png', px: 1200, mm: 50, name: '' });
	saved = $state.raw<Saved[]>([]);
	notice = $state.raw<{ text: string; bad: boolean } | null>(null);
	scan = $state<Scan | null>(null);

	payload = $derived(payloadOf(this.content));
	result = $derived.by((): { ok: Rendered; error: '' } | { ok: null; error: string } => {
		try {
			// An unfinished form still shows the design, using a stand-in link.
			return { ok: render(this.payload || 'https://example.com', this.design), error: '' };
		} catch {
			return {
				ok: null,
				error: 'That is too much for one code. Shorten it, or lower the error correction in Shape.'
			};
		}
	});
	ready = $derived(!!this.payload && !!this.result.ok);

	#past = $state.raw<Snapshot[]>([]);
	#future = $state.raw<Snapshot[]>([]);
	#current: Snapshot | null = null;
	#pending: Snapshot | null = null;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#noticeTimer: ReturnType<typeof setTimeout> | undefined;
	#applying = false;
	canUndo = $derived(this.#past.length > 0);
	canRedo = $derived(this.#future.length > 0);

	/** Restores the last session. Returns true if the address held a shared design. */
	load(): boolean {
		const work = readStore(WORK);
		if (work) this.#apply(revive(work));
		const saved = readStore(SAVED);
		if (Array.isArray(saved)) {
			this.saved = (saved as Partial<Saved>[]).map((s, i) => ({
				id: String(s?.id ?? i),
				name: String(s?.name ?? 'Untitled'),
				design: merge(defaultDesign(), s?.design)
			}));
		}
		this.output = merge(this.output, readStore(OUTPUT));
		if (!FORMATS.includes(this.output.format)) this.output.format = 'png';
		this.#current = this.#take();

		const shared = /^#d=([\w-]+)$/.exec(location.hash)?.[1];
		if (shared) {
			try {
				const bytes = Uint8Array.from(atob(shared.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
					c.charCodeAt(0)
				);
				const next = revive(JSON.parse(strFromU8(inflateSync(bytes))));
				this.#past = [this.#current];
				this.#apply(next);
				this.#current = next;
				this.notify('Opened the shared design. Undo brings yours back.');
			} catch {
				this.notify('That shared link is damaged or incomplete.', true);
			}
			return true;
		}
		return false;
	}

	#take(): Snapshot {
		return {
			content: $state.snapshot(this.content),
			design: $state.snapshot(this.design)
		};
	}

	#apply(s: Snapshot) {
		this.#applying = true;
		this.content = structuredClone(s.content);
		this.design = structuredClone(s.design);
	}

	/** Run inside an effect: tracks every edit, groups quick ones, and autosaves. */
	track() {
		const next = this.#take();
		if (this.#applying) {
			this.#applying = false;
			return;
		}
		this.#pending = next;
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => this.flush(), 350);
	}

	flush() {
		clearTimeout(this.#timer);
		if (!this.#pending) return;
		const next = this.#pending;
		this.#pending = null;
		if (this.#current && JSON.stringify(this.#current) !== JSON.stringify(next)) {
			this.#past = [...this.#past.slice(-99), this.#current];
			this.#future = [];
		}
		this.#current = next;
		this.#store(WORK, next);
	}

	#store(key: string, value: unknown): boolean {
		try {
			localStorage.setItem(key, JSON.stringify(value));
			return true;
		} catch {
			this.notify(
				'Browser storage is full, so this will not be kept after you close the page.',
				true
			);
			return false;
		}
	}

	undo() {
		this.flush();
		const previous = this.#past.at(-1);
		if (!previous || !this.#current) return;
		this.#past = this.#past.slice(0, -1);
		this.#future = [...this.#future, this.#current];
		this.#current = previous;
		this.#apply(previous);
		this.#store(WORK, previous);
	}

	redo() {
		this.flush();
		const next = this.#future.at(-1);
		if (!next || !this.#current) return;
		this.#future = this.#future.slice(0, -1);
		this.#past = [...this.#past, this.#current];
		this.#current = next;
		this.#apply(next);
		this.#store(WORK, next);
	}

	notify(text: string, bad = false) {
		this.notice = { text, bad };
		clearTimeout(this.#noticeTimer);
		this.#noticeTimer = setTimeout(() => (this.notice = null), bad ? 7000 : 3000);
	}

	toggle(panel: Panel) {
		this.panel = this.panel === panel ? null : panel;
	}

	/* ---------- style ---------- */

	template(patch: Parameters<typeof applyTemplate>[1]) {
		this.design = applyTemplate($state.snapshot(this.design), patch);
	}
	shuffle() {
		this.design = shuffle($state.snapshot(this.design));
	}
	reset() {
		this.design = defaultDesign();
		this.notify('Design reset. Undo brings it back.');
	}
	/** Puts one panel back to its defaults, keeping pictures, text and everything elsewhere. */
	resetPanel(panel: Panel) {
		const fresh = defaultDesign();
		const d = this.design;
		this.flush();
		if (panel === 'templates') {
			// Templates may move the centre image, so its place goes back too.
			const { x, y, size, roundness } = fresh.logo;
			this.template({ logo: { x, y, size, roundness } });
		} else if (panel === 'shape') {
			if (this.shapeTab === 'pattern') {
				d.body = { ...fresh.body, paint: d.body.paint };
				d.code = fresh.code;
			} else if (this.shapeTab === 'corners') d.eyes = fresh.eyes;
			else {
				d.silhouette = fresh.silhouette;
				d.background.margin = fresh.background.margin;
				d.background.radius = fresh.background.radius;
			}
		} else if (panel === 'color') {
			d.palette = fresh.palette;
			d.body.paint = fresh.body.paint;
			d.background.paint = fresh.background.paint;
			d.background.transparent = false;
			const { customColor, ringColor, pupilColor } = fresh.eyes;
			Object.assign(d.eyes, { customColor, ringColor, pupilColor });
			d.silhouette.borderColor = fresh.silhouette.borderColor;
			d.frame.color = fresh.frame.color;
			d.frame.textColor = d.frame.style === 'solid' ? '@paper' : '@ink';
			const { plateColor, borderColor, ink } = fresh.logo;
			Object.assign(d.logo, { plateColor, borderColor, ink });
		} else if (panel === 'image') {
			const { kind, src, ratio, icon, text } = d.logo;
			d.logo = { ...fresh.logo, kind, src, ratio, icon, text };
		} else if (panel === 'backdrop') {
			const { image, ratio, margin, radius } = d.background;
			d.background = { ...fresh.background, image, ratio, margin, radius };
		} else if (panel === 'frame') {
			const { style, text } = d.frame;
			const textColor = style === 'solid' ? '@paper' : '@ink';
			d.frame = { ...fresh.frame, style, text, textColor };
		} else if (panel === 'download') {
			this.output = { format: 'png', px: 1200, mm: 50, name: this.output.name };
		}
	}
	saveStyle(name: string) {
		const entry = {
			id: crypto.randomUUID(),
			name: name.trim() || `Style ${this.saved.length + 1}`,
			design: $state.snapshot(this.design)
		};
		const next = [entry, ...this.saved];
		if (this.#store(SAVED, next)) this.saved = next;
	}
	removeStyle(id: string) {
		this.saved = this.saved.filter((s) => s.id !== id);
		this.#store(SAVED, this.saved);
	}
	useStyle(s: Saved) {
		this.design = structuredClone(s.design);
	}

	fixing = $state(false);
	async fix() {
		if (this.fixing || !this.ready) return;
		this.fixing = true;
		const before = $state.snapshot(this.design);
		try {
			const fixed = await repair(this.payload, before);
			if (!fixed) {
				this.notify('Nothing helped. Shortening the content makes the biggest difference.', true);
				return;
			}
			this.design = fixed.design;
			this.notify(`Fixed: ${fixed.did.join(', ')}. Undo if you prefer it as it was.`);
		} finally {
			this.fixing = false;
		}
	}

	/* ---------- centre image ---------- */

	async usePicture(file: Blob, target: 'image' | 'backdrop' = 'image') {
		try {
			const { src, ratio } = await loadPicture(file);
			if (target === 'backdrop') {
				const fresh = { image: src, ratio, zoom: 1, panX: 0, panY: 0, transparent: false };
				Object.assign(this.design.background, fresh);
				this.panel = 'backdrop';
				return;
			}
			Object.assign(this.design.logo, { kind: 'image', src, ratio, zoom: 1, panX: 0, panY: 0 });
			this.panel = 'image';
		} catch (e) {
			this.notify(e instanceof Error ? e.message : 'Could not open that image.', true);
		}
	}

	pickPicture(target: 'image' | 'backdrop' = 'image') {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = 'image/*';
		input.onchange = () => {
			const file = input.files?.[0];
			if (file) void this.usePicture(file, target);
		};
		input.click();
	}

	/* ---------- output ---------- */

	keepOutput() {
		this.#store(OUTPUT, $state.snapshot(this.output));
	}

	#usable(): Rendered | null {
		if (this.ready) return this.result.ok;
		this.notify(this.result.error || 'Fill in the content first.', true);
		this.panel = 'content';
		return null;
	}

	async download(format: Format = this.output.format) {
		const r = this.#usable();
		if (!r) return;
		const { px, mm, name } = this.output;
		try {
			save(await toFile(r, format, px, mm), `${fileName(name || 'qr-code')}.${format}`);
		} catch {
			this.notify('The download failed. Try a smaller size.', true);
		}
	}

	async copyImage() {
		const r = this.#usable();
		if (!r) return;
		try {
			const png = rasterise(r, this.output.px).then(
				(c) =>
					new Promise<Blob>((ok, no) =>
						c.toBlob((b) => (b ? ok(b) : no(new Error('empty'))), 'image/png')
					)
			);
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
			this.notify('QR code copied');
		} catch {
			this.notify('This browser blocked copying. Use Download instead.', true);
		}
	}

	async copySvg() {
		const r = this.#usable();
		if (r) await this.#copyText(r.svg, 'SVG code copied');
	}

	async copyLink() {
		const snap = this.#take();
		const { logo, background } = snap.design;
		const dropped = (logo.kind === 'image' && !!logo.src) || !!background.image;
		logo.src = '';
		background.image = '';
		const bytes = deflateSync(strToU8(JSON.stringify(snap)), { level: 9 });
		const hash = btoa(String.fromCharCode(...bytes))
			.replaceAll('+', '-')
			.replaceAll('/', '_')
			.replaceAll('=', '');
		await this.#copyText(
			`${location.origin}${location.pathname}#d=${hash}`,
			dropped
				? 'Link copied, without your pictures'
				: 'Link copied. Anyone with it can edit a copy.'
		);
	}

	async #copyText(text: string, done: string) {
		try {
			await navigator.clipboard.writeText(text);
			this.notify(done);
		} catch {
			this.notify('This browser blocked copying.', true);
		}
	}
}

export const editor = new Editor();
