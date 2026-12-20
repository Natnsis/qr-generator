<script lang="ts">
	import CopyIcon from 'phosphor-svelte/lib/CopyIcon';
	import DownloadSimpleIcon from 'phosphor-svelte/lib/DownloadSimpleIcon';
	import { editor } from '#lib/editor.svelte.js';
	import { normaliseUrl } from '#lib/qr/content.js';
	import { FORMATS, save, zipAll } from '#lib/qr/export.js';
	import Choices from '#lib/ui/Choices.svelte';
	import Group from '#lib/ui/Group.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import Switch from '#lib/ui/Switch.svelte';

	const id = $props.id();
	let list = $state('');
	let busy = $state(false);
	const rows = $derived(
		list
			.split('\n')
			.map((l) => l.trim())
			.filter(Boolean)
	);
	const opaque = $derived(editor.output.format === 'jpg' || editor.output.format === 'pdf');
	const height = $derived(
		editor.result.ok
			? Math.round((editor.output.px * editor.result.ok.height) / editor.result.ok.width)
			: 0
	);
	const notes = {
		png: 'Best for most uses. Keeps transparency.',
		svg: 'Stays sharp at any size and opens in design tools.',
		jpg: 'Small files on a white background.',
		webp: 'Smallest file for websites.',
		pdf: 'A single page ready to print.'
	};

	$effect(() => {
		$state.snapshot(editor.output);
		editor.keepOutput();
	});

	async function batch() {
		busy = true;
		try {
			const { format, px, mm } = editor.output;
			// Lines that look like addresses become links; anything else stays as written.
			const payloads = rows.map((r) =>
				/^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(r) ? normaliseUrl(r) : r
			);
			const zip = await zipAll(
				payloads,
				$state.snapshot(editor.design),
				format,
				Math.min(px, 2000),
				mm
			);
			save(zip, 'qr-codes.zip');
		} catch {
			editor.notify('One of those lines is too long for a QR code.', true);
		} finally {
			busy = false;
		}
	}
</script>

<div class="grid gap-3">
	<Choices
		label="Format"
		hideLabel
		bind:value={editor.output.format}
		options={FORMATS.map((value) => ({ value, label: value.toUpperCase() }))}
	/>
	<p class="text-xs text-muted">{notes[editor.output.format]}</p>
	<Switch
		label="Transparent background"
		hint={editor.design.background.transparent
			? opaque
				? `${editor.output.format.toUpperCase()} files are always filled with white. Use PNG, SVG or WebP.`
				: 'Place it on a light, plain surface so it scans.'
			: undefined}
		bind:checked={editor.design.background.transparent}
	/>
	{#if editor.output.format !== 'svg'}
		<Slider
			label="Width"
			bind:value={editor.output.px}
			min={200}
			max={4000}
			step={50}
			unit="px"
			initial={1200}
			hint="{editor.output.px} by {height} pixels"
		/>
	{/if}
	{#if editor.output.format === 'pdf'}
		<Slider
			label="Printed width"
			bind:value={editor.output.mm}
			min={15}
			max={400}
			step={5}
			unit="mm"
			initial={50}
		/>
	{/if}
	<div class="grid gap-1">
		<label for="{id}-name" class="text-sm">File name</label>
		<input id="{id}-name" class="field" placeholder="qr-code" bind:value={editor.output.name} />
	</div>
	{#if editor.ready && editor.scan === 'fail'}
		<p class="text-sm text-alert">
			This design did not scan in our test.
			<button type="button" class="underline underline-offset-2" onclick={() => editor.fix()}>
				Fix it
			</button> before you share it.
		</p>
	{/if}
	<div class="grid grid-cols-2 gap-2">
		<button type="button" class="btn btn-main" onclick={() => editor.download()}>
			<DownloadSimpleIcon size={18} weight="bold" /> Download
		</button>
		<button type="button" class="btn" onclick={() => editor.copyImage()}>
			<CopyIcon size={18} weight="duotone" /> Copy image
		</button>
	</div>
</div>

<div class="mt-4">
	<Group title="Make many at once" open={false}>
		<div class="grid gap-1">
			<label for="{id}-list" class="text-sm">One link or text per line</label>
			<textarea id="{id}-list" class="field min-h-28" rows="5" bind:value={list}></textarea>
		</div>
		<button type="button" class="btn" disabled={!rows.length || busy} onclick={batch}>
			{busy
				? 'Making your codes'
				: rows.length
					? `Download ${rows.length} as a ZIP`
					: 'Download as a ZIP'}
		</button>
	</Group>
</div>
