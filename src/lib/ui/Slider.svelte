<script lang="ts">
	import ArrowCounterClockwiseIcon from 'phosphor-svelte/lib/ArrowCounterClockwiseIcon';

	type Props = {
		label: string;
		value: number;
		min: number;
		max: number;
		step?: number;
		/** The default, restored by the reset button. */
		initial: number;
		/** Shown value = stored value × scale. */
		scale?: number;
		unit?: string;
		hint?: string;
	};
	let {
		label,
		value = $bindable(),
		min,
		max,
		step = 1,
		initial,
		scale = 1,
		unit = '',
		hint
	}: Props = $props();

	const id = $props.id();
	const changed = $derived(Math.abs(value - initial) > step / 100);
	const shown = $derived(Math.round(value * scale * 100) / 100);
	const fill = $derived(((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100);

	function commit(e: Event & { currentTarget: HTMLInputElement }) {
		const next = e.currentTarget.valueAsNumber / scale;
		if (Number.isFinite(next)) value = Math.min(max, Math.max(min, next));
		e.currentTarget.value = String(shown);
	}
</script>

<div class="grid gap-0.5">
	<div class="flex items-center justify-between gap-3">
		<label for={id} class="text-sm">{label}</label>
		<span class="flex items-center text-sm text-muted">
			<button
				type="button"
				class="mr-0.5 grid size-7 place-items-center rounded-full hover:bg-well hover:text-ink {changed
					? ''
					: 'invisible'}"
				aria-label="Reset {label}"
				title="Reset to {Math.round(initial * scale * 100) / 100}{unit}"
				onclick={() => (value = initial)}
			>
				<ArrowCounterClockwiseIcon size={15} />
			</button>
			<input
				type="number"
				aria-label="{label}, exact value"
				value={shown}
				min={min * scale}
				max={max * scale}
				step={step * scale}
				onchange={commit}
				class="w-14 rounded-md bg-transparent px-1 py-0.5 text-right text-ink hover:bg-well focus:bg-well pointer-coarse:w-16"
			/>
			<span class="w-5 pl-0.5">{unit}</span>
		</span>
	</div>
	<input
		{id}
		type="range"
		{min}
		{max}
		{step}
		bind:value
		style:--fill="{fill}%"
		aria-describedby={hint ? `${id}-hint` : undefined}
	/>
	{#if hint}<p id="{id}-hint" class="text-xs text-muted">{hint}</p>{/if}
</div>

<style>
	input[type='number'] {
		appearance: textfield;
	}
	input[type='number']::-webkit-inner-spin-button {
		display: none;
	}
	input[type='range'] {
		appearance: none;
		width: 100%;
		height: 1.75rem;
		background: transparent;
		cursor: pointer;
		touch-action: pan-y;
	}
	input[type='range']::-webkit-slider-runnable-track {
		height: 6px;
		border-radius: 99px;
		background: linear-gradient(to right, var(--ink) var(--fill), var(--line) var(--fill));
	}
	input[type='range']::-moz-range-track {
		height: 6px;
		border-radius: 99px;
		background: linear-gradient(to right, var(--ink) var(--fill), var(--line) var(--fill));
	}
	input[type='range']::-webkit-slider-thumb {
		appearance: none;
		width: 20px;
		height: 20px;
		margin-top: -7px;
		border-radius: 99px;
		background: #fff;
		border: 2px solid light-dark(var(--ink), var(--canvas));
	}
	input[type='range']::-moz-range-thumb {
		box-sizing: border-box;
		width: 20px;
		height: 20px;
		border-radius: 99px;
		background: #fff;
		border: 2px solid light-dark(var(--ink), var(--canvas));
	}
</style>
