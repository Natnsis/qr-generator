<script lang="ts">
	import { editor, type Panel } from '#lib/editor.svelte.js';

	let w = $state(0);
	let h = $state(0);
	let sheet = $state<HTMLElement>();
	let snapped = $state(false);
	let moving = $state(false);

	const r = $derived(editor.result.ok);
	const scale = $derived(r ? Math.max(0, Math.min(w / r.width, h / r.height, 640 / r.width)) : 0);
	const pct = (v: number, of: number) => `${(v / of) * 100}%`;
	const frame = $derived(editor.design.frame);
	const panning = $derived(editor.panel === 'backdrop' && !!editor.design.background.image);

	const eyes = $derived(
		r
			? ([
					[0, 0],
					[r.count - 7, 0],
					[0, r.count - 7]
				] as const)
			: []
	);

	function open(panel: Panel, tab?: typeof editor.shapeTab) {
		if (tab) editor.shapeTab = tab;
		editor.panel = panel;
	}

	/** Runs `move` with the distance dragged, in module units. A press without a drag is a click. */
	function drag(
		e: PointerEvent & { currentTarget: HTMLElement },
		move: (dx: number, dy: number) => void,
		click?: () => void
	) {
		if (e.button) return;
		e.preventDefault();
		e.stopPropagation();
		const el = e.currentTarget;
		const { clientX, clientY, pointerId } = e;
		// Each drag is its own undo step.
		editor.flush();
		el.setPointerCapture(pointerId);
		const onmove = (m: PointerEvent) => {
			const [dx, dy] = [m.clientX - clientX, m.clientY - clientY];
			if (!moving && Math.hypot(dx, dy) < 4) return;
			moving = true;
			move(dx / scale, dy / scale);
		};
		const onend = (m: PointerEvent) => {
			el.removeEventListener('pointermove', onmove);
			el.removeEventListener('pointerup', onend);
			el.removeEventListener('pointercancel', onend);
			if (!moving && m.type === 'pointerup') click?.();
			moving = snapped = false;
		};
		el.addEventListener('pointermove', onmove);
		el.addEventListener('pointerup', onend);
		el.addEventListener('pointercancel', onend);
	}

	const limit = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

	function moveLogo(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (!r) return;
		const { count } = r;
		const { x, y } = editor.design.logo;
		drag(
			e,
			(dx, dy) => {
				let [nx, ny] = [x + dx / count, y + dy / count];
				if (Math.abs(nx) < 0.02) nx = 0;
				if (Math.abs(ny) < 0.02) ny = 0;
				snapped = nx === 0 && ny === 0;
				editor.design.logo.x = limit(nx, -0.5, 0.5);
				editor.design.logo.y = limit(ny, -0.5, 0.5);
			},
			() => open('image')
		);
	}

	function resizeLogo(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (!r?.logo) return;
		const { size } = editor.design.logo;
		const [hw, hh] = [r.logo.w / 2, r.logo.h / 2];
		const start = Math.hypot(hw, hh);
		drag(e, (dx, dy) => {
			const now = ((hw + dx) * hw + (hh + dy) * hh) / start;
			editor.design.logo.size = limit((size * now) / start, 0.08, 0.5);
		});
	}

	function logoKeys(e: KeyboardEvent) {
		const step = e.shiftKey ? 0.05 : 0.01;
		const logo = editor.design.logo;
		const moves: Record<string, () => void> = {
			ArrowLeft: () => (logo.x = limit(logo.x - step, -0.5, 0.5)),
			ArrowRight: () => (logo.x = limit(logo.x + step, -0.5, 0.5)),
			ArrowUp: () => (logo.y = limit(logo.y - step, -0.5, 0.5)),
			ArrowDown: () => (logo.y = limit(logo.y + step, -0.5, 0.5)),
			'+': () => (logo.size = limit(logo.size + step, 0.08, 0.5)),
			'=': () => (logo.size = limit(logo.size + step, 0.08, 0.5)),
			'-': () => (logo.size = limit(logo.size - step, 0.08, 0.5)),
			Enter: () => open('image'),
			Delete: () => (logo.kind = 'none'),
			Backspace: () => (logo.kind = 'none')
		};
		const run = moves[e.key];
		if (!run || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		e.stopPropagation();
		run();
	}

	function panBackdrop(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (!r) return;
		const { width, height } = r;
		const { panX, panY } = editor.design.background;
		if (!panning) return;
		drag(e, (dx, dy) => {
			editor.design.background.panX = limit(panX + dx / width, -1, 1);
			editor.design.background.panY = limit(panY + dy / height, -1, 1);
		});
	}

	// Attached by hand because wheel listeners must opt out of passive mode to stop scrolling.
	$effect(() => {
		const el = sheet;
		if (!el) return;
		const onwheel = (e: WheelEvent) => {
			const overLogo = (e.target as HTMLElement).closest('[data-logo]');
			if (!overLogo && !panning) return;
			e.preventDefault();
			const by = Math.exp(-e.deltaY * 0.0015);
			const { logo, background } = editor.design;
			if (overLogo) logo.size = limit(logo.size * by, 0.08, 0.5);
			else background.zoom = limit(background.zoom * by, 0.3, 5);
		};
		el.addEventListener('wheel', onwheel, { passive: false });
		return () => el.removeEventListener('wheel', onwheel);
	});
</script>

<div class="grid min-h-0 flex-1 place-items-center" bind:clientWidth={w} bind:clientHeight={h}>
	{#if r}
		<div
			bind:this={sheet}
			class="relative transition-[width,height] duration-200 ease-out {editor.design.background
				.transparent
				? 'checker'
				: ''}"
			style:width="{r.width * scale}px"
			style:height="{r.height * scale}px"
		>
			<div
				role="img"
				aria-label={editor.ready ? `QR code for ${editor.payload.slice(0, 80)}` : 'Sample QR code'}
				class="art size-full transition-opacity {editor.ready ? '' : 'opacity-30'}"
			>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- built by render(), which escapes all input -->
				{@html r.svg}
			</div>

			<!-- Click a part to edit it. The dock offers the same tools to keyboard users. -->
			<button
				type="button"
				tabindex="-1"
				class="spot inset-0 {panning ? 'cursor-move touch-none' : ''}"
				aria-label="Edit pattern"
				onpointerdown={panBackdrop}
				onclick={() => {
					if (!panning) open('shape', 'pattern');
				}}
			></button>
			{#each eyes as [x, y] (`${x}-${y}`)}
				<button
					type="button"
					tabindex="-1"
					class="spot"
					aria-label="Edit corners"
					style:left={pct(r.originX + x, r.width)}
					style:top={pct(r.originY + y, r.height)}
					style:width={pct(7, r.width)}
					style:height={pct(7, r.height)}
					onclick={() => open('shape', 'corners')}
				></button>
			{/each}
			{#if frame.style !== 'none' && frame.text.trim()}
				<button
					type="button"
					tabindex="-1"
					class="spot inset-x-0"
					aria-label="Edit frame"
					style:height={pct(frame.textSize * 1.9 + 1, r.height)}
					style:top={frame.position === 'top' ? 0 : undefined}
					style:bottom={frame.position === 'top' ? undefined : 0}
					onclick={() => open('frame')}
				></button>
			{/if}
			{#if r.logo}
				<div
					data-logo
					class="group absolute"
					style:left={pct(r.logo.x, r.width)}
					style:top={pct(r.logo.y, r.height)}
					style:width={pct(r.logo.w, r.width)}
					style:height={pct(r.logo.h, r.height)}
				>
					<button
						type="button"
						class="absolute inset-0 cursor-grab touch-none rounded-md group-hover:outline-2 group-hover:outline-offset-2 active:cursor-grabbing {editor.panel ===
							'image' || moving
							? 'outline-2 outline-offset-2 outline-[#3f7bf0]'
							: 'outline-[#3f7bf0]'}"
						aria-label="Centre image. Arrow keys move it, plus and minus resize it, Delete removes it."
						onpointerdown={moveLogo}
						onkeydown={logoKeys}
						ondblclick={() => Object.assign(editor.design.logo, { x: 0, y: 0 })}
					></button>
					<!-- Keyboard users resize with plus and minus on the button above. -->
					<div
						aria-hidden="true"
						class="absolute -right-3.5 -bottom-3.5 grid size-7 cursor-nwse-resize touch-none place-items-center group-hover:opacity-100 pointer-coarse:opacity-100 {editor.panel ===
						'image'
							? ''
							: 'opacity-0'}"
						onpointerdown={resizeLogo}
					>
						<span class="size-3.5 rounded-full border-2 border-[#3f7bf0] bg-white"></span>
					</div>
				</div>
				{#if snapped}
					<span
						class="pointer-events-none absolute inset-y-0 w-px bg-[#3f7bf0]"
						style:left={pct(r.originX + r.count / 2, r.width)}
					></span>
					<span
						class="pointer-events-none absolute inset-x-0 h-px bg-[#3f7bf0]"
						style:top={pct(r.originY + r.count / 2, r.height)}
					></span>
				{/if}
			{/if}
		</div>
	{:else}
		<p class="max-w-xs text-center text-sm text-alert" role="alert">{editor.result.error}</p>
	{/if}
</div>

<style>
	.art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.spot {
		position: absolute;
		border-radius: 6px;
	}
	.spot:hover {
		outline: 2px solid #3f7bf0;
		outline-offset: 2px;
	}
</style>
