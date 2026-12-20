<script lang="ts">
	/** Keys separated by spaces. "mod" is Command on a Mac and Ctrl elsewhere. */
	let { keys }: { keys: string } = $props();
	const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
</script>

<span class="flex gap-1" aria-hidden="true">
	{#each keys.split(' ') as key (key)}
		<kbd
			class="grid h-7 min-w-7 place-items-center rounded-lg bg-well px-1.5 font-mono text-xs text-muted group-hover:bg-raised group-hover:text-ink group-hover:shadow-sm"
		>
			{key === 'mod' ? (mac ? '⌘' : 'Ctrl') : key}
		</kbd>
	{/each}
</span>
