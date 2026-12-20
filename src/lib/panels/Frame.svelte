<script lang="ts">
	import { editor } from '#lib/editor.svelte.js';
	import Choices from '#lib/ui/Choices.svelte';
	import Color from '#lib/ui/Color.svelte';
	import Group from '#lib/ui/Group.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import Switch from '#lib/ui/Switch.svelte';

	const frame = $derived(editor.design.frame);
	const id = $props.id();

	// Text sits on the frame when it is filled and on the background otherwise.
	function restyle(style: typeof frame.style) {
		editor.design.frame.textColor = style === 'solid' ? '@paper' : '@ink';
	}
</script>

<Choices
	label="Frame style"
	hideLabel
	bind:value={
		() => editor.design.frame.style,
		(v) => {
			editor.design.frame.style = v;
			restyle(v);
		}
	}
	options={[
		{ value: 'none', label: 'None' },
		{ value: 'solid', label: 'Filled' },
		{ value: 'outline', label: 'Line' },
		{ value: 'plain', label: 'Text only' }
	]}
/>

{#if frame.style === 'none'}
	<p class="mt-3 text-sm text-muted">
		A frame adds a border and a short call to action, such as "Scan for the menu".
	</p>
{:else}
	<div class="mt-2">
		<Group title="Text">
			<div class="grid gap-1">
				<label for={id} class="text-sm">Message</label>
				<input {id} class="field" maxlength="40" bind:value={editor.design.frame.text} />
			</div>
			<Choices
				label="Position"
				bind:value={editor.design.frame.position}
				options={[
					{ value: 'top', label: 'Above' },
					{ value: 'bottom', label: 'Below' }
				]}
			/>
			<Choices
				label="Font"
				bind:value={editor.design.frame.font}
				options={[
					{ value: 'sans', label: 'Sans' },
					{ value: 'serif', label: 'Serif' },
					{ value: 'mono', label: 'Mono' },
					{ value: 'round', label: 'Round' }
				]}
			/>
			<Slider
				label="Text size"
				bind:value={editor.design.frame.textSize}
				min={1.5}
				max={8}
				step={0.1}
				initial={3.5}
				hint="Long messages shrink to fit."
			/>
			<Slider
				label="Letter spacing"
				bind:value={editor.design.frame.spacing}
				min={0}
				max={0.4}
				step={0.01}
				scale={100}
				unit="%"
				initial={0}
			/>
			<Switch label="Bold" bind:checked={editor.design.frame.bold} />
			<Color label="Text colour" bind:value={editor.design.frame.textColor} />
		</Group>
		<Group title="Border">
			{#if frame.style !== 'plain'}
				<Slider
					label="Thickness"
					bind:value={editor.design.frame.thickness}
					min={0.2}
					max={6}
					step={0.1}
					initial={1.5}
				/>
				<Color label="Frame colour" bind:value={editor.design.frame.color} />
			{/if}
			<Slider
				label="Edge roundness"
				bind:value={editor.design.frame.radius}
				min={0}
				max={12}
				step={0.1}
				initial={3}
			/>
		</Group>
	</div>
{/if}
