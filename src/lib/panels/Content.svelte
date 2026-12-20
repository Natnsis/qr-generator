<script lang="ts">
	import { editor } from '#lib/editor.svelte.js';
	import { CONTENT, type ContentKey, type ContentType } from '#lib/qr/content.js';

	const types = Object.entries(CONTENT as Record<ContentKey, ContentType>) as [
		ContentKey,
		ContentType
	][];
	const type = $derived<ContentType>(CONTENT[editor.content.type]);
	const values = $derived(editor.content.values[editor.content.type]);
	const id = $props.id();
</script>

<div class="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="What the code holds">
	{#each types as [key, t] (key)}
		<button
			type="button"
			class="rounded-full bg-well px-3 py-1.5 text-sm text-muted hover:text-ink aria-pressed:bg-ink aria-pressed:text-surface"
			aria-pressed={editor.content.type === key}
			onclick={() => (editor.content.type = key)}
		>
			{t.name}
		</button>
	{/each}
</div>

<div class="grid grid-cols-2 gap-3">
	{#each type.fields as f (editor.content.type + f.key)}
		{#if f.kind === 'check'}
			<label class="col-span-2 flex min-h-9 items-center gap-2 text-sm">
				<input
					type="checkbox"
					class="size-4 accent-ink"
					checked={!!values[f.key]}
					onchange={(e) => (values[f.key] = e.currentTarget.checked ? 'yes' : '')}
				/>
				{f.label}
			</label>
		{:else}
			<div class="grid gap-1 {f.half ? 'col-span-2 sm:col-span-1' : 'col-span-2'}">
				<label for="{id}-{f.key}" class="text-sm">
					{f.label}{#if f.required}<span class="text-muted">, required</span>{/if}
				</label>
				{#if f.kind === 'area'}
					<textarea
						id="{id}-{f.key}"
						class="field min-h-20"
						rows="3"
						placeholder={f.placeholder}
						bind:value={values[f.key]}></textarea>
				{:else if f.kind === 'select'}
					<select id="{id}-{f.key}" class="field" bind:value={values[f.key]}>
						{#each f.options ?? [] as [value, label] (value)}<option {value}>{label}</option>{/each}
					</select>
				{:else if f.kind === 'number'}
					<input
						id="{id}-{f.key}"
						class="field"
						inputmode="decimal"
						placeholder={f.placeholder}
						bind:value={values[f.key]}
					/>
				{:else}
					<input
						id="{id}-{f.key}"
						class="field"
						type={f.kind ?? 'text'}
						placeholder={f.placeholder}
						autocomplete="off"
						bind:value={values[f.key]}
					/>
				{/if}
			</div>
		{/if}
	{/each}
</div>

{#if editor.result.error}
	<p class="mt-4 text-sm text-alert" role="alert">{editor.result.error}</p>
{:else if editor.ready && editor.result.ok}
	<p class="mt-4 text-xs text-muted">
		{[...editor.payload].length} characters in a {editor.result.ok.count} by {editor.result.ok
			.count} code. Shorter content makes a simpler code that is easier to scan.
	</p>
{:else}
	<p class="mt-4 text-xs text-muted">
		Fill in the required fields to finish your code. The canvas shows a sample until then.
	</p>
{/if}
