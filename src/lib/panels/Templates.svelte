<script lang="ts">
	import ShuffleIcon from 'phosphor-svelte/lib/ShuffleIcon';
	import TrashIcon from 'phosphor-svelte/lib/TrashIcon';
	import { editor } from '#lib/editor.svelte.js';
	import { merge, type Design } from '#lib/qr/design.js';
	import { TEMPLATES, applyTemplate } from '#lib/qr/presets.js';
	import { render } from '#lib/qr/render.js';

	let name = $state('');
	const id = $props.id();
	const base = $derived($state.snapshot(editor.design));

	// A short stand-in keeps the small previews readable; colours and pictures are the real ones.
	const thumb = (design: Design, key: string) =>
		render('https://a.co', merge(design, { code: { version: 0 } }), key).svg;
</script>

{#snippet card(design: Design, label: string, key: string, use: () => void)}
	<button
		type="button"
		class="grid w-full gap-2 rounded-card bg-raised p-2 text-center text-sm shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_2px_var(--ink)]"
		onclick={use}
	>
		<span class="thumb grid aspect-square place-items-center" aria-hidden="true">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- built by render(), which escapes all input -->
			{@html thumb(design, key)}
		</span>
		<span class="truncate">{label}</span>
	</button>
{/snippet}

<div class="mb-3 flex items-center justify-between gap-3">
	<p class="text-sm text-muted">Pick a form. Your colours and pictures stay.</p>
	<button type="button" class="btn shrink-0" onclick={() => editor.shuffle()}>
		<ShuffleIcon size={18} weight="duotone" /> Shuffle
	</button>
</div>

<div class="grid grid-cols-3 gap-2">
	{#each TEMPLATES as t, i (t.name)}
		{@render card(applyTemplate(base, t.patch), t.name, `t${i}`, () => editor.template(t.patch))}
	{/each}
</div>

<h3 class="mt-6 mb-2 text-sm font-semibold">Your styles</h3>
<form
	class="flex gap-2"
	onsubmit={(e) => {
		e.preventDefault();
		editor.saveStyle(name);
		name = '';
	}}
>
	<label for={id} class="sr-only">Style name</label>
	<input {id} class="field" placeholder="Name this style" maxlength="40" bind:value={name} />
	<button class="btn">Save current</button>
</form>
{#if editor.saved.length}
	<div class="mt-3 grid grid-cols-3 gap-2">
		{#each editor.saved as s (s.id)}
			<div class="relative">
				{@render card(s.design, s.name, `s${s.id}`, () => editor.useStyle(s))}
				<button
					type="button"
					class="absolute top-1 right-1 grid size-8 place-items-center rounded-control bg-surface text-muted hover:text-alert"
					aria-label="Delete {s.name}"
					onclick={() => editor.removeStyle(s.id)}
				>
					<TrashIcon size={16} weight="duotone" />
				</button>
			</div>
		{/each}
	</div>
{:else}
	<p class="mt-2 text-xs text-muted">Saved styles stay in this browser.</p>
{/if}

<style>
	.thumb :global(svg) {
		max-width: 100%;
		max-height: 100%;
		width: 100%;
		height: 100%;
	}
</style>
