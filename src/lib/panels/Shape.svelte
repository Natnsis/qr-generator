<script lang="ts">
	import { editor } from '#lib/editor.svelte.js';
	import {
		MODULE_SHAPES,
		PUPIL_SHAPES,
		RING_SHAPES,
		defaultDesign,
		type Design
	} from '#lib/qr/design.js';
	import { bodyPath, pupilPath, ringPath, ringRule, roundRect } from '#lib/qr/render.js';
	import { SILHOUETTES, outline, type Silhouette } from '#lib/qr/silhouette.js';
	import Choices from '#lib/ui/Choices.svelte';
	import Color from '#lib/ui/Color.svelte';
	import Group from '#lib/ui/Group.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import Switch from '#lib/ui/Switch.svelte';

	const base = defaultDesign();
	const d = $derived(editor.design);

	const MODULES: Record<Design['body']['shape'], string> = {
		square: 'Square',
		fluid: 'Flowing',
		dot: 'Dot',
		diamond: 'Diamond',
		leaf: 'Leaf',
		star: 'Star',
		'bars-v': 'Columns',
		'bars-h': 'Rows'
	};
	const CORNERS: Record<Design['eyes']['ring'] | Design['eyes']['pupil'], string> = {
		rounded: 'Rounded',
		leaf: 'Leaf',
		drop: 'Drop',
		dots: 'Dots',
		diamond: 'Diamond',
		star: 'Star'
	};
	const list = <T extends string>(keys: readonly T[], names: Record<T, string>) =>
		keys.map((value) => ({ value, label: names[value] }));

	const sample = ['1101', '1011', '0110', '1101'];
	const sampleDark = (x: number, y: number) => sample[y]?.[x] === '1';
	const silhouettePath = (s: Silhouette) => {
		if (s === 'square') return { d: roundRect(0, 0, 20, 20, 2), box: '0 0 20 20' };
		const o = outline(s, 20);
		return { d: o.path(0, 0), box: `0 0 ${o.width} ${o.height}` };
	};
	const silhouettes = Object.fromEntries(SILHOUETTES.map((s) => [s, silhouettePath(s)])) as Record<
		Silhouette,
		{ d: string; box: string }
	>;
	const hasRoundness = $derived(!['dot', 'diamond', 'star'].includes(d.body.shape));
	const hasVariation = $derived(
		['square', 'dot', 'diamond', 'leaf', 'star'].includes(d.body.shape)
	);
</script>

<Choices
	label="Part of the code"
	hideLabel
	bind:value={editor.shapeTab}
	options={[
		{ value: 'pattern', label: 'Pattern' },
		{ value: 'corners', label: 'Corners' },
		{ value: 'outline', label: 'Outline' }
	]}
/>

<div class="mt-4 grid gap-3">
	{#if editor.shapeTab === 'pattern'}
		{#snippet moduleArt(shape: Design['body']['shape'])}
			<svg viewBox="-0.2 -0.2 4.4 4.4" class="size-9" aria-hidden="true">
				<path
					fill="currentColor"
					d={bodyPath(sampleDark, [0, 0, 4, 4], {
						shape,
						size: shape === 'fluid' || shape === 'star' || shape === 'diamond' ? 1 : 0.85,
						roundness: shape === 'square' ? 0 : 1,
						variation: 0
					})}
				/>
			</svg>
		{/snippet}
		<Choices
			label="Pattern shape"
			hideLabel
			options={list(MODULE_SHAPES, MODULES)}
			bind:value={editor.design.body.shape}
			art={moduleArt}
		/>
		{#if d.body.shape !== 'fluid'}
			<Slider
				label="Size"
				bind:value={editor.design.body.size}
				min={0.4}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={1}
			/>
		{/if}
		{#if hasRoundness}
			<Slider
				label="Roundness"
				bind:value={editor.design.body.roundness}
				min={0}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={base.body.roundness}
			/>
		{/if}
		{#if hasVariation}
			<Slider
				label="Size variation"
				bind:value={editor.design.body.variation}
				min={0}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={0}
			/>
		{/if}
		<Group title="Code structure" open={false}>
			<Choices
				label="Error correction"
				bind:value={editor.design.code.level}
				options={(['auto', 'L', 'M', 'Q', 'H'] as const).map((value) => ({
					value,
					label: value === 'auto' ? 'Auto' : value
				}))}
			/>
			<p class="text-xs text-muted">
				Higher levels survive more damage and bigger images, but make the code denser. Auto uses H
				when there is a centre image and M otherwise.
			</p>
			<Slider
				label="Minimum density"
				bind:value={editor.design.code.version}
				min={0}
				max={20}
				initial={0}
				hint="0 uses the smallest code that fits. Higher adds finer detail."
			/>
			<Slider
				label="Arrangement"
				bind:value={editor.design.code.mask}
				min={-1}
				max={7}
				initial={-1}
				hint="-1 picks the most readable. 0 to 7 rearrange the same content."
			/>
		</Group>
	{:else if editor.shapeTab === 'corners'}
		{#snippet ringArt(ring: Design['eyes']['ring'])}
			<svg viewBox="-0.3 -0.3 7.6 7.6" class="size-9" aria-hidden="true">
				<path
					fill="currentColor"
					fill-rule={ringRule(ring)}
					d={ringPath(0, 0, { ring, ringRoundness: ring === 'rounded' ? 0.5 : 1 }, 2)}
				/>
			</svg>
		{/snippet}
		{#snippet pupilArt(pupil: Design['eyes']['pupil'])}
			<svg viewBox="1 1 5 5" class="size-8" aria-hidden="true">
				<path
					fill="currentColor"
					d={pupilPath(0, 0, { pupil, pupilRoundness: pupil === 'rounded' ? 0.5 : 1 }, 2)}
				/>
			</svg>
		{/snippet}
		<Choices
			label="Ring"
			options={list(RING_SHAPES, CORNERS)}
			bind:value={editor.design.eyes.ring}
			art={ringArt}
		/>
		{#if d.eyes.ring !== 'dots'}
			<Slider
				label="Ring roundness"
				bind:value={editor.design.eyes.ringRoundness}
				min={0}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={base.eyes.ringRoundness}
			/>
		{/if}
		<Choices
			label="Centre"
			columns={5}
			options={list(PUPIL_SHAPES, CORNERS)}
			bind:value={editor.design.eyes.pupil}
			art={pupilArt}
		/>
		{#if d.eyes.pupil === 'rounded' || d.eyes.pupil === 'leaf'}
			<Slider
				label="Centre roundness"
				bind:value={editor.design.eyes.pupilRoundness}
				min={0}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={base.eyes.pupilRoundness}
			/>
		{/if}
		<Switch label="Own colours" bind:checked={editor.design.eyes.customColor} />
		{#if d.eyes.customColor}
			<Color label="Ring" bind:value={editor.design.eyes.ringColor} />
			<Color label="Centre" bind:value={editor.design.eyes.pupilColor} />
		{/if}
	{:else}
		{#snippet silhouetteArt(s: Silhouette)}
			<svg viewBox={silhouettes[s].box} class="size-9" aria-hidden="true">
				<path fill="currentColor" d={silhouettes[s].d} />
			</svg>
		{/snippet}
		<Choices
			label="Overall shape"
			hideLabel
			columns={3}
			options={SILHOUETTES.map((value) => ({
				value,
				label: value[0].toUpperCase() + value.slice(1)
			}))}
			bind:value={editor.design.silhouette.shape}
			art={silhouetteArt}
		/>
		{#if d.silhouette.shape === 'square'}
			<Slider
				label="Space around the code"
				bind:value={editor.design.background.margin}
				min={0}
				max={10}
				step={0.5}
				initial={4}
				hint="4 is the official minimum for print."
			/>
			<Slider
				label="Edge roundness"
				bind:value={editor.design.background.radius}
				min={0}
				max={1}
				step={0.01}
				scale={100}
				unit="%"
				initial={0}
			/>
		{:else}
			<Switch label="Fill with pattern" bind:checked={editor.design.silhouette.fill} />
			<Slider
				label="Space around the code"
				bind:value={editor.design.silhouette.gap}
				min={1}
				max={8}
				step={0.5}
				initial={2}
			/>
		{/if}
		<Slider
			label="Border"
			bind:value={editor.design.silhouette.border}
			min={0}
			max={4}
			step={0.1}
			initial={0}
		/>
		{#if d.silhouette.border > 0}
			<Color label="Border colour" bind:value={editor.design.silhouette.borderColor} />
		{/if}
	{/if}
</div>
