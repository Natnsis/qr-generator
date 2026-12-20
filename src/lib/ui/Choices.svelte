<script lang="ts" generics="T extends string">
	import type { Snippet } from 'svelte';

	type Props = {
		label: string;
		options: readonly { value: T; label: string }[];
		value: T;
		/** Draws a picture for the option; without it the options are a text bar. */
		art?: Snippet<[T]>;
		columns?: number;
		hideLabel?: boolean;
	};
	let { label, options, value = $bindable(), art, columns = 4, hideLabel }: Props = $props();
	const id = $props.id();
</script>

<fieldset>
	<legend class={hideLabel ? 'sr-only' : 'mb-1.5 text-sm'}>{label}</legend>
	<div
		class={art ? 'grid gap-1.5' : 'flex rounded-control bg-well p-1'}
		style:grid-template-columns={art ? `repeat(${columns}, minmax(0, 1fr))` : undefined}
	>
		{#each options as o (o.value)}
			<label
				class="cursor-pointer text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ink {art
					? 'grid justify-items-center gap-1 rounded-control bg-well px-1 pt-2.5 pb-1.5 text-xs text-muted hover:text-ink has-checked:bg-raised has-checked:text-ink has-checked:shadow-[inset_0_0_0_2px_var(--ink)]'
					: 'flex-1 rounded-[7px] px-2 py-1.5 text-sm text-muted hover:text-ink has-checked:bg-raised has-checked:text-ink has-checked:shadow-sm'}"
			>
				<input type="radio" name={id} value={o.value} bind:group={value} class="sr-only" />
				{#if art}{@render art(o.value)}{/if}
				{o.label}
			</label>
		{/each}
	</div>
</fieldset>
