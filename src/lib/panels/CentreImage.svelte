<script lang="ts">
	import CameraIcon from 'phosphor-svelte/lib/CameraIcon';
	import UploadSimpleIcon from 'phosphor-svelte/lib/UploadSimpleIcon';
	import { editor } from '#lib/editor.svelte.js';
	import { ICON_NAMES, iconLabel, iconSvg } from '#lib/qr/icons.js';
	import Choices from '#lib/ui/Choices.svelte';
	import Color from '#lib/ui/Color.svelte';
	import Group from '#lib/ui/Group.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import Switch from '#lib/ui/Switch.svelte';

	const logo = $derived(editor.design.logo);
	const id = $props.id();

	const spots = [
		['Centre', 0, 0],
		['Right edge', 0.39, 0],
		['Bottom edge', 0, 0.39],
		['Bottom right', 0.385, 0.385]
	] as const;
	const place = (x: number, y: number) => Object.assign(editor.design.logo, { x, y });
</script>

<Choices
	label="Centre image type"
	hideLabel
	bind:value={editor.design.logo.kind}
	options={[
		{ value: 'none', label: 'None' },
		{ value: 'image', label: 'Image' },
		{ value: 'icon', label: 'Icon' },
		{ value: 'text', label: 'Text' }
	]}
/>

<div class="mt-3 grid gap-3">
	{#if logo.kind === 'none' || logo.kind === 'image'}
		<div class="grid grid-cols-2 gap-2">
			<button type="button" class="btn" onclick={() => editor.pickPicture()}>
				<UploadSimpleIcon size={18} weight="duotone" />
				{logo.src ? 'Replace' : 'Upload'}
			</button>
			<button type="button" class="btn" onclick={() => (editor.camera = true)}>
				<CameraIcon size={18} weight="duotone" /> Take a photo
			</button>
		</div>
		<p class="text-xs text-muted">You can also drop or paste an image anywhere on the page.</p>
	{:else if logo.kind === 'icon'}
		<div class="grid grid-cols-7 gap-1" role="group" aria-label="Icon">
			{#each ICON_NAMES as name (name)}
				<button
					type="button"
					class="grid aspect-square place-items-center rounded-control bg-white hover:shadow-[inset_0_0_0_2px_var(--muted)] aria-pressed:shadow-[inset_0_0_0_2px_#1b1440] dark:bg-[#d9d7e4]"
					aria-label={iconLabel(name)}
					title={iconLabel(name)}
					aria-pressed={logo.icon === name}
					onclick={() => (editor.design.logo.icon = name)}
				>
					<img src={iconSvg(name, '#1b1440')} alt="" class="size-5" />
				</button>
			{/each}
		</div>
		<Color label="Icon colour" bind:value={editor.design.logo.ink} />
	{:else}
		<div class="grid gap-1">
			<label for={id} class="text-sm">Text</label>
			<input {id} class="field" maxlength="12" bind:value={editor.design.logo.text} />
		</div>
		<Color label="Text colour" bind:value={editor.design.logo.ink} />
	{/if}
</div>

{#if logo.kind !== 'none' && (logo.kind !== 'image' || logo.src)}
	<div class="mt-2">
		<Group title="Place">
			<p class="text-xs text-muted">Drag it on the canvas to move it, or its handle to resize.</p>
			<Slider
				label="Size"
				bind:value={editor.design.logo.size}
				min={0.08}
				max={0.5}
				step={0.005}
				scale={100}
				unit="%"
				initial={0.24}
			/>
			<div class="flex flex-wrap gap-1.5">
				{#each spots as [label, x, y] (label)}
					<button
						type="button"
						class="rounded-full bg-well px-3 py-1.5 text-xs text-muted hover:text-ink aria-pressed:bg-ink aria-pressed:text-surface"
						aria-pressed={logo.x === x && logo.y === y}
						onclick={() => place(x, y)}
					>
						{label}
					</button>
				{/each}
			</div>
			<Slider
				label="Across"
				bind:value={editor.design.logo.x}
				min={-0.5}
				max={0.5}
				step={0.005}
				scale={100}
				unit="%"
				initial={0}
			/>
			<Slider
				label="Down"
				bind:value={editor.design.logo.y}
				min={-0.5}
				max={0.5}
				step={0.005}
				scale={100}
				unit="%"
				initial={0}
			/>
		</Group>
		<Group title="Crop">
			{#if logo.kind === 'image'}
				<Choices
					label="Outline"
					bind:value={editor.design.logo.box}
					options={[
						{ value: 'square', label: 'Square' },
						{ value: 'image', label: 'Match image' }
					]}
				/>
				<Choices
					label="Fit"
					bind:value={editor.design.logo.fit}
					options={[
						{ value: 'contain', label: 'Show all' },
						{ value: 'cover', label: 'Fill' }
					]}
				/>
			{/if}
			<Slider
				label="Edge roundness"
				bind:value={editor.design.logo.roundness}
				min={0}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={0.3}
				hint="100% makes a circle."
			/>
			<Slider
				label="Zoom"
				bind:value={editor.design.logo.zoom}
				min={0.3}
				max={4}
				step={0.05}
				unit="x"
				initial={1}
			/>
			<Slider
				label="Shift across"
				bind:value={editor.design.logo.panX}
				min={-1}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={0}
			/>
			<Slider
				label="Shift down"
				bind:value={editor.design.logo.panY}
				min={-1}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={0}
			/>
			<Slider
				label="Rotate"
				bind:value={editor.design.logo.rotate}
				min={-180}
				max={180}
				unit="°"
				initial={0}
			/>
		</Group>
		<Group title="Badge and border">
			<Switch label="Badge behind the image" bind:checked={editor.design.logo.plate} />
			{#if logo.plate}
				<Color label="Badge colour" bind:value={editor.design.logo.plateColor} />
			{/if}
			<Slider
				label="Padding"
				bind:value={editor.design.logo.padding}
				min={0}
				max={0.4}
				step={0.01}
				scale={100}
				unit="%"
				initial={0.08}
			/>
			<Slider
				label="Border"
				bind:value={editor.design.logo.border}
				min={0}
				max={2}
				step={0.05}
				initial={0}
			/>
			{#if logo.border > 0}
				<Color label="Border colour" bind:value={editor.design.logo.borderColor} />
			{/if}
			<Switch
				label="Clear the pattern behind"
				hint="Keeps dots from peeking out around the image"
				bind:checked={editor.design.logo.clear}
			/>
			{#if logo.clear}
				<Slider
					label="Clear space"
					bind:value={editor.design.logo.gap}
					min={0}
					max={3}
					step={0.1}
					initial={0.5}
				/>
			{/if}
		</Group>
		<Group title="Effects" open={false}>
			<Slider
				label="Opacity"
				bind:value={editor.design.logo.opacity}
				min={0.1}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={1}
			/>
			<Slider
				label="Shadow"
				bind:value={editor.design.logo.shadow}
				min={0}
				max={2}
				step={0.05}
				initial={0}
			/>
			{#if logo.kind === 'image'}
				<Switch label="Black and white" bind:checked={editor.design.logo.gray} />
			{/if}
		</Group>
		<button type="button" class="btn w-full" onclick={() => (editor.design.logo.kind = 'none')}>
			Remove from code
		</button>
	</div>
{/if}
