<script lang="ts">
	import { editor } from '#lib/editor.svelte.js';
	import { THEMES } from '#lib/qr/presets.js';
	import Choices from '#lib/ui/Choices.svelte';
	import Color from '#lib/ui/Color.svelte';
	import Group from '#lib/ui/Group.svelte';
	import PaintField from '#lib/ui/PaintField.svelte';
	import Switch from '#lib/ui/Switch.svelte';

	let tab = $state<'themes' | 'custom'>('themes');
	const d = $derived(editor.design);
	const active = (p: (typeof THEMES)[number]['palette']) =>
		Object.entries(p).every(([k, v]) => d.palette[k as keyof typeof p] === v);
</script>

{#snippet swatch(color: string, label: string)}
	<span
		class="size-5 shrink-0 rounded-md shadow-[inset_0_0_0_1px_rgb(128_128_150/0.4)] sm:size-6"
		style:background={color}
		title={label}
	></span>
{/snippet}

<Choices
	label="Colour view"
	hideLabel
	bind:value={tab}
	options={[
		{ value: 'themes', label: 'Themes' },
		{ value: 'custom', label: 'Customize' }
	]}
/>

{#if tab === 'themes'}
	<div class="mt-3 grid grid-cols-2 gap-2 max-[340px]:grid-cols-1">
		{#each THEMES as t (t.name)}
			<button
				type="button"
				class="min-w-0 rounded-card bg-raised p-3 text-left shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_2px_var(--muted)] aria-pressed:shadow-[inset_0_0_0_2px_var(--ink)]"
				aria-pressed={active(t.palette)}
				onclick={() => (editor.design.palette = { ...t.palette })}
			>
				<span class="mb-2 block truncate text-sm font-medium">{t.name}</span>
				<span
					class="flex flex-wrap gap-x-4 gap-y-2 border-t border-dotted border-line pt-2 text-xs text-muted"
				>
					<span class="grid gap-1">
						Background
						<span class="flex gap-1">
							{@render swatch(t.palette.paper, 'Paper')}{@render swatch(t.palette.tint, 'Tint')}
						</span>
					</span>
					<span class="grid gap-1">
						Code
						<span class="flex gap-1">
							{@render swatch(t.palette.ink, 'Ink')}{@render swatch(t.palette.accent, 'Accent')}
						</span>
					</span>
				</span>
			</button>
		{/each}
	</div>
{:else}
	<Group title="Palette">
		<p class="text-xs text-muted">Change one of these and every part linked to it follows.</p>
		<Color label="Paper" linkable={false} bind:value={editor.design.palette.paper} />
		<Color label="Ink" linkable={false} bind:value={editor.design.palette.ink} />
		<Color label="Accent" linkable={false} bind:value={editor.design.palette.accent} />
		<Color label="Tint" linkable={false} bind:value={editor.design.palette.tint} />
	</Group>
	<Group title="Code">
		<PaintField label="Pattern" bind:paint={editor.design.body.paint} />
		<Switch label="Corners have their own colours" bind:checked={editor.design.eyes.customColor} />
		{#if d.eyes.customColor}
			<Color label="Corner rings" bind:value={editor.design.eyes.ringColor} />
			<Color label="Corner centres" bind:value={editor.design.eyes.pupilColor} />
		{/if}
	</Group>
	<Group title="Background">
		<Switch label="Transparent" bind:checked={editor.design.background.transparent} />
		{#if !d.background.transparent}
			<PaintField label="Fill" bind:paint={editor.design.background.paint} />
		{/if}
		<Color label="Border" bind:value={editor.design.silhouette.borderColor} />
	</Group>
	<Group title="Frame">
		<Color label="Frame" bind:value={editor.design.frame.color} />
		<Color label="Text" bind:value={editor.design.frame.textColor} />
	</Group>
	<Group title="Centre image">
		<Color label="Badge" bind:value={editor.design.logo.plateColor} />
		<Color label="Badge border" bind:value={editor.design.logo.borderColor} />
		<Color label="Icon or text" bind:value={editor.design.logo.ink} />
	</Group>
{/if}
