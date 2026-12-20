<script lang="ts">
	let {
		label,
		checked = $bindable(),
		hint
	}: { label: string; checked: boolean; hint?: string } = $props();
</script>

<label class="flex min-h-9 cursor-pointer items-center justify-between gap-4 text-sm">
	<span>
		{label}
		{#if hint}<span class="block text-xs text-muted">{hint}</span>{/if}
	</span>
	<input
		type="checkbox"
		role="switch"
		bind:checked
		class="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-muted/50 transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-ink checked:before:translate-x-4 dark:checked:before:bg-canvas"
	/>
</label>
