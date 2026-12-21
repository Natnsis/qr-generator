<script lang="ts">
	import { editor } from '#lib/editor.svelte.js';
	import { TOKENS, type Palette } from '#lib/qr/design.js';

	type Props = {
		label: string;
		value: string;
		/** Palette colours themselves cannot link to the palette. */
		linkable?: boolean;
	};
	let { label, value = $bindable(), linkable = true }: Props = $props();

	const names: Record<keyof Palette, string> = {
		paper: 'Paper',
		ink: 'Ink',
		accent: 'Accent',
		tint: 'Tint'
	};
	const linked = $derived(value.startsWith('@'));
	const color = $derived(
		linked ? (editor.design.palette[value.slice(1) as keyof Palette] ?? '#000000') : value
	);

	function typed(e: Event & { currentTarget: HTMLInputElement }) {
		let v = e.currentTarget.value.trim().replace(/^#?/, '#').toLowerCase();
		if (/^#[0-9a-f]{3}$/.test(v)) v = v.replace(/[0-9a-f]/g, '$&$&');
		if (/^#[0-9a-f]{6}$/.test(v)) value = v;
		e.currentTarget.value = color;
	}
</script>

<div class="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1">
	<span class="text-sm">{label}</span>
	<div class="flex flex-wrap items-center gap-1.5">
		{#if linkable}
			{#each TOKENS as token (token)}
				<button
					type="button"
					class="size-6 shrink-0 rounded-md shadow-[inset_0_0_0_1px_rgb(128_128_150/0.45)] aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink pointer-coarse:size-7"
					style:background={editor.design.palette[token]}
					aria-label="{label}: use palette {names[token]}"
					title={names[token]}
					aria-pressed={value === `@${token}`}
					onclick={() => (value = `@${token}`)}
				></button>
			{/each}
		{/if}
		<span
			class="ml-1 flex items-center gap-1.5 rounded-lg bg-well p-1 {linkable && !linked
				? 'shadow-[inset_0_0_0_2px_var(--ink)]'
				: ''}"
		>
			<input
				type="color"
				aria-label="{label}: pick a colour"
				title="Pick any colour"
				value={color}
				oninput={(e) => (value = e.currentTarget.value)}
				class="size-6 cursor-pointer pointer-coarse:size-7"
			/>
			<input
				type="text"
				aria-label="{label}: hex code"
				value={color}
				maxlength="7"
				spellcheck="false"
				onchange={typed}
				class="h-7 w-[4.25rem] bg-transparent text-xs pointer-coarse:w-[5.25rem]"
			/>
		</span>
	</div>
</div>

<style>
	input[type='color'] {
		appearance: none;
		padding: 0;
		border: 0;
		background: none;
	}
	input[type='color']::-webkit-color-swatch-wrapper {
		padding: 0;
	}
	input[type='color']::-webkit-color-swatch {
		border: 1px solid rgb(128 128 150 / 0.45);
		border-radius: 6px;
	}
	input[type='color']::-moz-color-swatch {
		border: 1px solid rgb(128 128 150 / 0.45);
		border-radius: 6px;
	}
</style>
