<script lang="ts">
	import type { Component } from 'svelte';
	import ArrowCounterClockwiseIcon from 'phosphor-svelte/lib/ArrowCounterClockwiseIcon';
	import CameraIcon from 'phosphor-svelte/lib/CameraIcon';
	import CircleHalfIcon from 'phosphor-svelte/lib/CircleHalfIcon';
	import CodeIcon from 'phosphor-svelte/lib/CodeIcon';
	import CopyIcon from 'phosphor-svelte/lib/CopyIcon';
	import ShareNetworkIcon from 'phosphor-svelte/lib/ShareNetworkIcon';
	import ShuffleIcon from 'phosphor-svelte/lib/ShuffleIcon';
	import UploadSimpleIcon from 'phosphor-svelte/lib/UploadSimpleIcon';
	import { editor } from '#lib/editor.svelte.js';
	import Keys from '#lib/ui/Keys.svelte';

	let { ontheme }: { ontheme: () => void } = $props();

	const items: { label: string; keys: string; icon: Component; run: () => unknown }[] = [
		{
			label: 'Upload image',
			keys: 'I',
			icon: UploadSimpleIcon,
			run: () => editor.pickPicture()
		},
		{ label: 'Take a photo', keys: 'C', icon: CameraIcon, run: () => (editor.camera = true) },
		{ label: 'Shuffle design', keys: 'R', icon: ShuffleIcon, run: () => editor.shuffle() },
		{ label: 'Copy image', keys: 'mod C', icon: CopyIcon, run: () => editor.copyImage() },
		{ label: 'Copy SVG code', keys: 'V', icon: CodeIcon, run: () => editor.copySvg() },
		{ label: 'Copy edit link', keys: 'L', icon: ShareNetworkIcon, run: () => editor.copyLink() },
		{ label: 'Light or dark', keys: 'T', icon: CircleHalfIcon, run: () => ontheme() },
		{
			label: 'Reset design',
			keys: 'X',
			icon: ArrowCounterClockwiseIcon,
			run: () => editor.reset()
		}
	];
</script>

<ul class="-mx-2">
	{#each items as { label, keys, icon: Icon, run } (label)}
		<li>
			<button
				type="button"
				class="group flex min-h-12 w-full items-center gap-3 rounded-full px-4 text-left text-muted hover:bg-well hover:text-ink focus-visible:text-ink"
				onclick={run}
			>
				<Icon size={22} weight="duotone" class="text-ink" />
				<span class="flex-1 font-medium">{label}</span>
				<Keys {keys} />
			</button>
		</li>
	{/each}
</ul>
