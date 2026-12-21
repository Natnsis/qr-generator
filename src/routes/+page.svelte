<script lang="ts">
	import { replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount, tick, type Component } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import ArrowCounterClockwiseIcon from 'phosphor-svelte/lib/ArrowCounterClockwiseIcon';
	import ArrowUUpLeftIcon from 'phosphor-svelte/lib/ArrowUUpLeftIcon';
	import ArrowUUpRightIcon from 'phosphor-svelte/lib/ArrowUUpRightIcon';
	import DotsThreeCircleIcon from 'phosphor-svelte/lib/DotsThreeCircleIcon';
	import DownloadSimpleIcon from 'phosphor-svelte/lib/DownloadSimpleIcon';
	import FrameCornersIcon from 'phosphor-svelte/lib/FrameCornersIcon';
	import ImageSquareIcon from 'phosphor-svelte/lib/ImageSquareIcon';
	import MountainsIcon from 'phosphor-svelte/lib/MountainsIcon';
	import PaletteIcon from 'phosphor-svelte/lib/PaletteIcon';
	import ShapesIcon from 'phosphor-svelte/lib/ShapesIcon';
	import SquaresFourIcon from 'phosphor-svelte/lib/SquaresFourIcon';
	import TextboxIcon from 'phosphor-svelte/lib/TextboxIcon';
	import XIcon from 'phosphor-svelte/lib/XIcon';
	import { editor, type Panel } from '#lib/editor.svelte.js';
	import { CONTENT } from '#lib/qr/content.js';
	import { scan } from '#lib/qr/export.js';
	import { isInverted } from '#lib/qr/repair.js';
	import Backdrop from '#lib/panels/Backdrop.svelte';
	import CentreImage from '#lib/panels/CentreImage.svelte';
	import Colors from '#lib/panels/Colors.svelte';
	import ContentPanel from '#lib/panels/Content.svelte';
	import Download from '#lib/panels/Download.svelte';
	import Frame from '#lib/panels/Frame.svelte';
	import More from '#lib/panels/More.svelte';
	import Shape from '#lib/panels/Shape.svelte';
	import Templates from '#lib/panels/Templates.svelte';
	import Camera from '#lib/ui/Camera.svelte';
	import Logo from '#lib/ui/Logo.svelte';
	import Stage from '#lib/ui/Stage.svelte';

	const TOOLS: { id: Panel; label: string; title: string; key: string; icon: Component }[] = [
		{ id: 'content', label: 'Content', title: 'Content', key: '1', icon: TextboxIcon },
		{ id: 'templates', label: 'Templates', title: 'Templates', key: '2', icon: SquaresFourIcon },
		{ id: 'color', label: 'Colours', title: 'Colours', key: '3', icon: PaletteIcon },
		{ id: 'shape', label: 'Shape', title: 'Shape', key: '4', icon: ShapesIcon },
		{ id: 'image', label: 'Image', title: 'Centre image', key: '5', icon: ImageSquareIcon },
		{ id: 'backdrop', label: 'Backdrop', title: 'Background', key: '6', icon: MountainsIcon },
		{ id: 'frame', label: 'Frame', title: 'Frame', key: '7', icon: FrameCornersIcon },
		{ id: 'more', label: 'More', title: 'More', key: '8', icon: DotsThreeCircleIcon },
		{ id: 'download', label: 'Download', title: 'Download', key: 'D', icon: DownloadSimpleIcon }
	];

	const RESETTABLE = new Set<Panel>([
		'templates',
		'color',
		'shape',
		'image',
		'backdrop',
		'frame',
		'download'
	]);

	let winW = $state(1280);
	let winH = $state(800);
	let panelH = $state(0);
	let dropping = $state(false);
	let loaded = $state(false);
	let dock = $state<HTMLElement>();
	let quick = $state<HTMLInputElement>();
	let anchor = $state({ x: 0, y: 0 });

	const sideQuery = new MediaQuery(
		'(min-width: 1024px), (orientation: landscape) and (min-width: 640px)'
	);
	const wide = $derived(sideQuery.current);
	const tool = $derived(TOOLS.find((t) => t.id === editor.panel));
	const panelTop = $derived(Math.max(8, Math.min(anchor.y - panelH / 2, winH - panelH - 8)));
	const type = $derived(editor.content.type);

	onMount(() => {
		const theme = localStorage.getItem('qr.theme');
		if (theme) document.documentElement.dataset.theme = theme;
		const shared = editor.load();
		// Drop the design from the address so a reload keeps later edits. The router is ready next tick.
		if (shared) setTimeout(() => void replaceState(resolve('/'), {}));
		loaded = true;
		if (matchMedia('(pointer: fine)').matches) quick?.select();
	});

	$effect(() => {
		if (loaded) editor.track();
	});

	// Keep the popover's pointer on its button.
	$effect(() => {
		const id = editor.panel;
		if (!id || !winW || !winH) return;
		const b = dock?.querySelector(`[data-tool="${id}"]`)?.getBoundingClientRect();
		if (b) anchor = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
	});

	// Read the finished code back shortly after each change.
	$effect(() => {
		const r = editor.result.ok;
		const { payload, ready } = editor;
		if (!loaded || !r || !ready) {
			editor.scan = null;
			return;
		}
		let stale = false;
		const timer = setTimeout(() => {
			void scan(r, payload)
				.catch(() => null)
				.then((result) => {
					if (!stale) editor.scan = result;
				});
		}, 250);
		return () => {
			stale = true;
			clearTimeout(timer);
		};
	});

	function switchTheme() {
		const root = document.documentElement;
		const dark = root.dataset.theme
			? root.dataset.theme === 'dark'
			: matchMedia('(prefers-color-scheme: dark)').matches;
		root.dataset.theme = dark ? 'light' : 'dark';
		try {
			localStorage.setItem('qr.theme', root.dataset.theme);
		} catch {
			// Private windows may refuse storage; the theme still applies for this visit.
		}
	}

	async function close() {
		const id = editor.panel;
		editor.panel = null;
		await tick();
		dock?.querySelector<HTMLElement>(`[data-tool="${id}"]`)?.focus();
	}

	const typing = (t: EventTarget | null) =>
		t instanceof HTMLElement &&
		t.matches('textarea, select, input:not([type=range], [type=radio], [type=checkbox])');

	function onkeydown(e: KeyboardEvent) {
		if (editor.camera) return;
		if (e.key === 'Escape' && editor.panel) {
			void close();
			return;
		}
		if (typing(e.target)) return;
		const key = e.key.toLowerCase();
		const run = (action: () => unknown) => {
			e.preventDefault();
			action();
		};
		if (e.ctrlKey || e.metaKey) {
			if (key === 'z') run(() => (e.shiftKey ? editor.redo() : editor.undo()));
			else if (key === 'y') run(() => editor.redo());
			else if (key === 's') run(() => editor.download());
			else if (key === 'c' && !getSelection()?.toString()) run(() => editor.copyImage());
			return;
		}
		if (e.altKey) return;
		const t = TOOLS.find((t) => t.key.toLowerCase() === key);
		if (t) return run(() => editor.toggle(t.id));
		const actions: Record<string, () => unknown> = {
			i: () => editor.pickPicture(),
			c: () => (editor.camera = true),
			r: () => editor.shuffle(),
			v: () => editor.copySvg(),
			l: () => editor.copyLink(),
			t: switchTheme,
			x: () => editor.reset(),
			'/': () => quick?.focus()
		};
		if (actions[key]) run(actions[key]);
	}

	const imageIn = (data: DataTransfer | null) =>
		[...(data?.files ?? [])].find((f) => f.type.startsWith('image/'));

	function onpaste(e: ClipboardEvent) {
		const image = imageIn(e.clipboardData);
		if (image) {
			e.preventDefault();
			void editor.usePicture(image, editor.panel === 'backdrop' ? 'backdrop' : 'image');
			return;
		}
		if (typing(e.target)) return;
		const text = e.clipboardData?.getData('text/plain').trim();
		if (!text) return;
		e.preventDefault();
		const link = /^(https?:\/\/|www\.)\S+$/i.test(text);
		editor.content.type = link ? 'url' : 'text';
		if (link) editor.content.values.url.url = text;
		else editor.content.values.text.text = text;
	}

	function ondrop(e: DragEvent) {
		e.preventDefault();
		dropping = false;
		const image = imageIn(e.dataTransfer);
		if (image) void editor.usePicture(image, editor.panel === 'backdrop' ? 'backdrop' : 'image');
		else editor.notify('Drop an image file to place it in your code.', true);
	}
</script>

<svelte:head>
	<title>QR code generator: design one that looks like yours</title>
	<meta
		name="description"
		content="Make a QR code in any shape, colour or style, with your own image in it. Free, no account, and nothing you type leaves your browser."
	/>
</svelte:head>

<svelte:window bind:innerWidth={winW} bind:innerHeight={winH} {onkeydown} {onpaste} />
<svelte:document
	ondragover={(e: DragEvent) => {
		if (!e.dataTransfer?.types.includes('Files')) return;
		e.preventDefault();
		dropping = true;
	}}
	ondragleave={(e: DragEvent) => {
		if (!e.relatedTarget) dropping = false;
	}}
	{ondrop}
/>

<div
	class="canvas @container fixed inset-0 flex flex-col overflow-hidden text-ink transition-[padding] duration-200 {editor.panel
		? 'side:pr-[31rem] stack:pb-[calc(46dvh+4.25rem+var(--edge))] short:side:pr-[27rem]'
		: 'side:pr-28 stack:pb-[calc(4.25rem+var(--edge))] short:side:pr-20'}"
>
	<header class="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 @xl:flex-nowrap @xl:p-4">
		<h1 class="flex items-center gap-2.5 text-base font-semibold whitespace-nowrap">
			<Logo /> QR generator
		</h1>
		<div
			class="order-last flex w-full min-w-0 items-center rounded-full bg-surface p-1 shadow-float @xl:order-none @xl:mx-auto @xl:max-w-md @xl:flex-1 {editor.panel
				? '@max-xl:hidden'
				: ''}"
		>
			<button
				type="button"
				class="shrink-0 rounded-full bg-well px-3 py-2 text-sm font-medium hover:bg-line"
				aria-label="Content type: {CONTENT[type].name}. Change"
				onclick={() => (editor.panel = 'content')}
			>
				{CONTENT[type].name}
			</button>
			{#if type === 'url' || type === 'text'}
				<input
					bind:this={quick}
					class="quick min-w-0 flex-1 bg-transparent px-3 py-2 text-sm"
					aria-label={type === 'url' ? 'Web address' : 'Text'}
					placeholder={type === 'url' ? 'Type or paste a link' : 'Type anything'}
					autocomplete="off"
					spellcheck="false"
					bind:value={
						() =>
							type === 'url' ? editor.content.values.url.url : editor.content.values.text.text,
						(v) => {
							if (type === 'url') editor.content.values.url.url = v;
							else editor.content.values.text.text = v;
						}
					}
				/>
			{:else}
				<button
					type="button"
					class="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm text-muted hover:text-ink"
					onclick={() => (editor.panel = 'content')}
				>
					{editor.ready ? 'Edit details' : 'Fill in the details'}
				</button>
			{/if}
		</div>
		<div class="ml-auto flex rounded-full bg-surface p-1 shadow-float @xl:ml-0">
			<button
				type="button"
				class="grid size-9 place-items-center rounded-full hover:bg-well disabled:opacity-35"
				aria-label="Undo"
				title="Undo"
				disabled={!editor.canUndo}
				onclick={() => editor.undo()}
			>
				<ArrowUUpLeftIcon size={19} />
			</button>
			<button
				type="button"
				class="grid size-9 place-items-center rounded-full hover:bg-well disabled:opacity-35"
				aria-label="Redo"
				title="Redo"
				disabled={!editor.canRedo}
				onclick={() => editor.redo()}
			>
				<ArrowUUpRightIcon size={19} />
			</button>
		</div>
	</header>

	<main
		class="flex min-h-0 flex-1 flex-col items-stretch gap-1 px-4 pb-1 @xl:gap-4 @xl:px-10 @xl:pb-5"
	>
		<Stage />
		<div class="flex min-h-9 items-center justify-center gap-3 text-sm" aria-live="polite">
			{#if !editor.ready}
				{#if !editor.result.error}
					<button
						type="button"
						class="min-h-9 text-muted underline underline-offset-2 hover:text-ink"
						onclick={() => (editor.panel = 'content')}
					>
						Add your content to finish the code
					</button>
				{/if}
			{:else if editor.scan === 'good'}
				<span class="text-good">
					Scans well{isInverted(editor.design)
						? ', though a few older apps struggle with light on dark'
						: ''}
				</span>
			{:else if editor.scan}
				<span class={editor.scan === 'fail' ? 'text-alert' : 'text-warn'}>
					{editor.scan === 'fail' ? 'Does not scan' : 'Hard to scan when small'}
				</span>
				<button
					type="button"
					class="btn min-h-9"
					disabled={editor.fixing}
					onclick={() => editor.fix()}
				>
					{editor.fixing ? 'Fixing' : 'Fix it'}
				</button>
			{/if}
		</div>
	</main>
</div>

<nav
	bind:this={dock}
	aria-label="Tools"
	class="fixed z-20 rounded-panel bg-surface p-1 shadow-float side:top-1/2 side:right-4 side:flex side:max-h-[calc(100dvh-1rem)] side:-translate-y-1/2 side:flex-col side:overflow-y-auto stack:inset-x-2 stack:bottom-(--edge) stack:grid stack:grid-cols-9 md:stack:inset-x-auto md:stack:left-1/2 md:stack:flex md:stack:-translate-x-1/2 md:stack:rounded-full md:stack:p-1.5 short:side:right-2"
>
	{#each TOOLS as { id, label, key, icon: Icon } (id)}
		<button
			type="button"
			data-tool={id}
			class="grid h-12 min-w-0 shrink-0 place-items-center content-center gap-0.5 rounded-[18px] text-xs side:h-14 side:w-[4.4rem] md:stack:h-14 md:stack:w-[4.4rem] md:stack:rounded-full short:side:h-9 short:side:w-11 {id ===
			'download'
				? 'bg-ink text-surface side:mt-1'
				: editor.panel === id
					? 'bg-well text-ink'
					: 'text-muted hover:bg-well hover:text-ink'}"
			aria-label={label}
			aria-expanded={editor.panel === id}
			aria-controls="panel"
			title="{label} ({key})"
			onclick={() => editor.toggle(id)}
		>
			<Icon size={23} weight="duotone" />
			<span class="stack:max-md:hidden short:hidden">{label}</span>
		</button>
	{/each}
</nav>

{#if tool}
	<section
		id="panel"
		aria-label={tool.title}
		bind:offsetHeight={panelH}
		class="fixed z-10 flex flex-col rounded-panel bg-surface shadow-float side:right-28 side:max-h-[calc(100dvh-1rem)] side:w-[23.5rem] stack:inset-x-2 stack:bottom-[calc(4.25rem+var(--edge))] stack:mx-auto stack:max-h-[46dvh] stack:max-w-lg md:stack:bottom-[calc(5.25rem+var(--edge))] short:side:right-[4.5rem]"
		style:top={wide ? `${panelTop}px` : undefined}
	>
		<span
			class="absolute size-4 rotate-45 bg-surface"
			style={wide
				? `right:-7px;top:${Math.max(24, Math.min(anchor.y - panelTop, panelH - 24)) - 8}px`
				: `bottom:-7px;left:${anchor.x - Math.max(8, (winW - 512) / 2) - 8}px`}
		></span>
		<div class="flex items-center justify-between px-5 pt-4 pb-2">
			<h2 class="mr-auto font-semibold">{tool.title}</h2>
			{#if RESETTABLE.has(tool.id)}
				<button
					type="button"
					class="mr-1 flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm text-muted hover:bg-well hover:text-ink"
					aria-label="Reset {tool.id === 'shape' ? editor.shapeTab : tool.title} to defaults"
					onclick={() => editor.resetPanel(tool.id)}
				>
					<ArrowCounterClockwiseIcon size={16} /> Reset
				</button>
			{/if}
			<button
				type="button"
				class="-mr-2 grid size-9 place-items-center rounded-full text-muted hover:bg-well hover:text-ink"
				aria-label="Close {tool.title}"
				onclick={close}
			>
				<XIcon size={18} />
			</button>
		</div>
		<div class="relative min-h-0 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">
			{#if tool.id === 'content'}<ContentPanel />
			{:else if tool.id === 'templates'}<Templates />
			{:else if tool.id === 'color'}<Colors />
			{:else if tool.id === 'shape'}<Shape />
			{:else if tool.id === 'image'}<CentreImage />
			{:else if tool.id === 'backdrop'}<Backdrop />
			{:else if tool.id === 'frame'}<Frame />
			{:else if tool.id === 'more'}<More ontheme={switchTheme} />
			{:else}<Download />{/if}
		</div>
	</section>
{/if}

<Camera />

<div class="pointer-events-none fixed inset-x-4 top-16 z-30 flex justify-center" aria-live="polite">
	{#if editor.notice}
		<p
			class="max-w-md rounded-card bg-ink px-4 py-2.5 text-center text-sm text-surface shadow-float"
		>
			{editor.notice.text}
		</p>
	{/if}
</div>

{#if dropping}
	<div
		class="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-panel border-2 border-dashed border-ink bg-canvas/80 text-lg font-semibold"
	>
		{editor.panel === 'backdrop'
			? 'Drop to use as the background'
			: 'Drop to place it in your code'}
	</div>
{/if}

<style>
	.canvas {
		background: radial-gradient(circle, var(--grid) 1px, transparent 1.4px) 0 0 / 22px 22px
			var(--canvas);
	}
	.quick:focus {
		outline: none;
	}
	div:has(> .quick:focus-visible) {
		outline: 2px solid var(--ink);
	}
</style>
