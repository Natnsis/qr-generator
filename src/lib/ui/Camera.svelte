<script lang="ts">
	import CameraRotateIcon from 'phosphor-svelte/lib/CameraRotateIcon';
	import { editor } from '#lib/editor.svelte.js';

	let dialog: HTMLDialogElement;
	let video = $state<HTMLVideoElement>();
	let facing = $state<'user' | 'environment'>('user');
	let error = $state('');
	let ready = $state(false);

	$effect(() => {
		if (editor.camera && !dialog.open) dialog.showModal();
		if (!editor.camera && dialog.open) dialog.close();
	});

	$effect(() => {
		if (!editor.camera) return;
		const facingMode = facing;
		let stream: MediaStream | undefined;
		let cancelled = false;
		error = '';
		ready = false;
		void (async () => {
			try {
				if (!navigator.mediaDevices) throw new DOMException('', 'NotFoundError');
				stream = await navigator.mediaDevices.getUserMedia({
					video: { facingMode, width: { ideal: 1280 } }
				});
				if (cancelled) stream.getTracks().forEach((t) => t.stop());
				else if (video) video.srcObject = stream;
			} catch (e) {
				if (cancelled) return;
				const denied = e instanceof DOMException && e.name === 'NotAllowedError';
				error = denied
					? 'Camera access is blocked. Allow it in your browser settings, then try again.'
					: 'No camera was found. You can upload an image instead.';
			}
		})();
		return () => {
			cancelled = true;
			stream?.getTracks().forEach((t) => t.stop());
		};
	});

	function capture() {
		if (!video) return;
		const side = Math.min(video.videoWidth, video.videoHeight);
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = Math.min(800, side);
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		if (facing === 'user') {
			// Match the mirrored preview.
			ctx.translate(canvas.width, 0);
			ctx.scale(-1, 1);
		}
		const [x, y] = [(video.videoWidth - side) / 2, (video.videoHeight - side) / 2];
		ctx.drawImage(video, x, y, side, side, 0, 0, canvas.width, canvas.height);
		canvas.toBlob(
			(blob) => {
				if (!blob) return;
				editor.camera = false;
				editor.design.logo.fit = 'cover';
				void editor.usePicture(blob);
			},
			'image/jpeg',
			0.92
		);
	}
</script>

<dialog
	bind:this={dialog}
	aria-label="Take a photo"
	onclose={() => (editor.camera = false)}
	class="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-panel bg-surface p-4 text-ink shadow-float backdrop:bg-black/50"
>
	{#if error}
		<p class="px-2 py-6 text-center text-sm" role="alert">{error}</p>
		<div class="grid grid-cols-2 gap-2">
			<button
				type="button"
				class="btn"
				onclick={() => {
					editor.camera = false;
					editor.pickPicture();
				}}
			>
				Upload an image
			</button>
			<button type="button" class="btn" onclick={() => (editor.camera = false)}>Close</button>
		</div>
	{:else if editor.camera}
		<video
			bind:this={video}
			autoplay
			playsinline
			muted
			onloadeddata={() => (ready = true)}
			class="aspect-square w-full rounded-card bg-well object-cover {facing === 'user'
				? '-scale-x-100'
				: ''}"
		></video>
		<div class="mt-3 flex gap-2">
			<button type="button" class="btn" onclick={() => (editor.camera = false)}>Cancel</button>
			<button type="button" class="btn btn-main flex-1" disabled={!ready} onclick={capture}>
				{ready ? 'Use this photo' : 'Starting camera'}
			</button>
			<button
				type="button"
				class="btn px-3"
				aria-label="Switch camera"
				onclick={() => (facing = facing === 'user' ? 'environment' : 'user')}
			>
				<CameraRotateIcon size={20} weight="duotone" />
			</button>
		</div>
	{/if}
</dialog>
