const MAX = 800;

const read = (blob: Blob) =>
	new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(new Error('Could not read that file'));
		reader.readAsDataURL(blob);
	});

/** Loads a picture for the centre of the code, shrinking big ones so designs stay light. */
export async function loadPicture(file: Blob): Promise<{ src: string; ratio: number }> {
	if (!file.type.startsWith('image/')) throw new Error('That file is not an image.');
	const src = await read(file);
	const image = new Image();
	image.src = src;
	try {
		await image.decode();
	} catch {
		throw new Error('This browser cannot open that image. Try a PNG, JPG, WebP or SVG.');
	}
	const w = image.naturalWidth || 512;
	const h = image.naturalHeight || 512;
	// Keep small vectors as they are so they stay sharp at any size.
	if (file.type === 'image/svg+xml' && file.size < 200_000) return { src, ratio: w / h };
	const scale = Math.min(1, MAX / Math.max(w, h));
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(w * scale));
	canvas.height = Math.max(1, Math.round(h * scale));
	canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
	const photo = file.type === 'image/jpeg';
	return { src: canvas.toDataURL(photo ? 'image/jpeg' : 'image/png', 0.9), ratio: w / h };
}
