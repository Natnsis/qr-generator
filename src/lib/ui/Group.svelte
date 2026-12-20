<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		title,
		open = true,
		children
	}: { title: string; open?: boolean; children: Snippet } = $props();
</script>

<details {open} class="group/g border-t border-line first-of-type:border-t-0">
	<summary
		class="flex list-none items-center justify-between py-3 text-sm font-semibold after:text-muted after:content-['+'] group-open/g:after:content-['-']"
	>
		{title}
	</summary>
	<div class="grid gap-3 pb-4">{@render children()}</div>
</details>
