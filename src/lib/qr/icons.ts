const files = import.meta.glob<string>(
	'/node_modules/@phosphor-icons/core/assets/fill/{link,globe,wifi-high,envelope,phone,map-pin,calendar-dots,heart,star,coffee,fork-knife,shopping-bag,music-notes,camera,gift,ticket,download-simple,instagram-logo,facebook-logo,tiktok-logo,youtube-logo,telegram-logo,whatsapp-logo,x-logo,linkedin-logo,github-logo,spotify-logo,paypal-logo}-fill.svg',
	{ query: '?raw', import: 'default', eager: true }
);

const icons = new Map(
	Object.entries(files).map(([path, svg]) => [
		path.replace(/^.*\/(.+)-fill\.svg$/, '$1'),
		// Tighten the artwork's built-in padding so icons fill the badge like a logo would.
		svg.replace('viewBox="0 0 256 256"', 'viewBox="16 16 224 224"')
	])
);

export const ICON_NAMES = [...icons.keys()];
export const iconLabel = (name: string) => name.replace('-logo', '').replaceAll('-', ' ');

export function iconSvg(name: string, color: string): string {
	const svg = (icons.get(name) ?? icons.get('link') ?? '').replace('currentColor', color);
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
