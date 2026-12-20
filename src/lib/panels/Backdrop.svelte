<script lang="ts">
	import UploadSimpleIcon from 'phosphor-svelte/lib/UploadSimpleIcon';
	import { editor } from '#lib/editor.svelte.js';
	import Choices from '#lib/ui/Choices.svelte';
	import PaintField from '#lib/ui/PaintField.svelte';
	import Group from '#lib/ui/Group.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import Switch from '#lib/ui/Switch.svelte';

	const bg = $derived(editor.design.background);
</script>

<Group title="Fill">
	<Switch label="Transparent" bind:checked={editor.design.background.transparent} />
	{#if bg.transparent}
		<p class="text-xs text-muted">Place it on a light, plain surface or it may not scan.</p>
	{:else}
		<PaintField label="Fill" bind:paint={editor.design.background.paint} />
	{/if}
</Group>

<Group title="Background image">
	<button type="button" class="btn" onclick={() => editor.pickPicture('backdrop')}>
		<UploadSimpleIcon size={18} weight="duotone" />
		{bg.image ? 'Replace image' : 'Upload an image'}
	</button>
	{#if bg.image && bg.transparent}
		<p class="text-xs text-muted">Your image is hidden while the background is transparent.</p>
	{:else if bg.image}
		<p class="text-xs text-muted">Drag on the canvas to move it while this panel is open.</p>
		<Slider
			label="Strength"
			bind:value={editor.design.background.opacity}
			min={0.05}
			max={1}
			step={0.01}
			scale={100}
			unit="%"
			initial={0.55}
		/>
		<Slider
			label="Halo around the code"
			bind:value={editor.design.background.halo}
			min={0}
			max={1.5}
			step={0.05}
			initial={0.5}
			hint="Lifts the code off a busy image. Raise it if scanning fails."
		/>
		<Choices
			label="Fit"
			bind:value={editor.design.background.fit}
			options={[
				{ value: 'cover', label: 'Fill' },
				{ value: 'contain', label: 'Show all' }
			]}
		/>
		<Slider
			label="Zoom"
			bind:value={editor.design.background.zoom}
			min={0.3}
			max={5}
			step={0.05}
			unit="x"
			initial={1}
		/>
		<Slider
			label="Shift across"
			bind:value={editor.design.background.panX}
			min={-1}
			max={1}
			step={0.01}
			scale={100}
			unit="%"
			initial={0}
		/>
		<Slider
			label="Shift down"
			bind:value={editor.design.background.panY}
			min={-1}
			max={1}
			step={0.01}
			scale={100}
			unit="%"
			initial={0}
		/>
		<Slider
			label="Blur"
			bind:value={editor.design.background.blur}
			min={0}
			max={3}
			step={0.05}
			initial={0}
		/>
		<Switch label="Black and white" bind:checked={editor.design.background.gray} />
		<button type="button" class="btn" onclick={() => (editor.design.background.image = '')}>
			Remove image
		</button>
	{/if}
</Group>
