<script lang="ts">
	import type { Paint } from '#lib/qr/design.js';
	import Choices from './Choices.svelte';
	import Color from './Color.svelte';
	import Slider from './Slider.svelte';

	let { label, paint = $bindable() }: { label: string; paint: Paint } = $props();

	function add() {
		const last = paint.stops[paint.stops.length - 1];
		paint.stops.splice(-1, 0, { color: last.color, at: 50 });
	}
</script>

<div class="grid gap-2">
	<Choices
		{label}
		bind:value={paint.kind}
		options={[
			{ value: 'solid', label: 'Solid' },
			{ value: 'linear', label: 'Linear' },
			{ value: 'radial', label: 'Radial' }
		]}
	/>
	{#if paint.kind === 'solid'}
		<Color label="Colour" bind:value={paint.color} />
	{:else}
		{#each paint.stops as stop, i (i)}
			<div class="grid gap-1">
				<Color label="Stop {i + 1}" bind:value={stop.color} />
				<Slider
					label="Stop {i + 1} position"
					bind:value={stop.at}
					min={0}
					max={100}
					unit="%"
					initial={i === 0 ? 0 : i === paint.stops.length - 1 ? 100 : 50}
				/>
				{#if paint.stops.length > 2}
					<button
						type="button"
						class="justify-self-end text-xs text-muted underline underline-offset-2 hover:text-ink"
						onclick={() => paint.stops.splice(i, 1)}
					>
						Remove stop {i + 1}
					</button>
				{/if}
			</div>
		{/each}
		{#if paint.kind === 'linear'}
			<Slider label="Angle" bind:value={paint.angle} min={0} max={360} initial={45} unit="°" />
		{/if}
		{#if paint.stops.length < 5}
			<button type="button" class="btn" onclick={add}>Add a colour stop</button>
		{/if}
	{/if}
</div>
