export type Field = {
	key: string;
	label: string;
	kind?:
		| 'text'
		| 'url'
		| 'tel'
		| 'email'
		| 'number'
		| 'password'
		| 'datetime-local'
		| 'area'
		| 'check'
		| 'select';
	placeholder?: string;
	options?: [value: string, label: string][];
	half?: boolean;
	required?: boolean;
};
export type Values = Record<string, string>;
export type ContentType = {
	name: string;
	fields: Field[];
	/** Turns the form into the text stored in the code, or '' when it is incomplete. */
	build: (v: Values) => string;
};

const wifi = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
const card = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
const digits = (s: string) => s.replace(/\D/g, '');
const phone = (s: string) => s.replace(/[^\d+]/g, '');
const stamp = (s: string) => (s ? s.replace(/[-:]/g, '').slice(0, 13) + '00' : '');
const query = (params: Record<string, string>) => {
	const q = Object.entries(params)
		.filter(([, v]) => v)
		.map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
		.join('&');
	return q ? `?${q}` : '';
};
const line = (key: string, value: string) => (value ? `${key}:${value}` : '');
const lines = (...l: string[]) => l.filter(Boolean).join('\r\n');

export function normaliseUrl(raw: string): string {
	const url = raw.trim();
	return !url || (/^[a-z][a-z\d+.-]*:/i.test(url) && !/^[\w.-]+:\d+(\/|$)/.test(url))
		? url
		: `https://${url}`;
}

export const CONTENT = {
	url: {
		name: 'Link',
		fields: [
			{
				key: 'url',
				label: 'Web address',
				kind: 'url',
				placeholder: 'example.com/menu',
				required: true
			}
		],
		build: (v) => normaliseUrl(v.url)
	},
	text: {
		name: 'Text',
		fields: [
			{ key: 'text', label: 'Text', kind: 'area', placeholder: 'Anything you like', required: true }
		],
		build: (v) => v.text
	},
	wifi: {
		name: 'Wi-Fi',
		fields: [
			{ key: 'ssid', label: 'Network name', placeholder: 'Cafe guest', required: true },
			{ key: 'password', label: 'Password' },
			{
				key: 'security',
				label: 'Security',
				kind: 'select',
				options: [
					['WPA', 'WPA, WPA2 or WPA3'],
					['WEP', 'WEP'],
					['nopass', 'None']
				]
			},
			{ key: 'hidden', label: 'This network is hidden', kind: 'check' }
		],
		build: (v) => {
			if (!v.ssid) return '';
			const open = v.security === 'nopass' || !v.password;
			return `WIFI:T:${open ? 'nopass' : v.security || 'WPA'};S:${wifi(v.ssid)};${open ? '' : `P:${wifi(v.password)};`}${v.hidden ? 'H:true;' : ''};`;
		}
	},
	contact: {
		name: 'Contact',
		fields: [
			{ key: 'first', label: 'First name', half: true, required: true },
			{ key: 'last', label: 'Last name', half: true },
			{ key: 'phone', label: 'Mobile', kind: 'tel', half: true },
			{ key: 'work', label: 'Work phone', kind: 'tel', half: true },
			{ key: 'email', label: 'Email', kind: 'email' },
			{ key: 'org', label: 'Company', half: true },
			{ key: 'title', label: 'Job title', half: true },
			{ key: 'site', label: 'Website', kind: 'url' },
			{ key: 'street', label: 'Street' },
			{ key: 'city', label: 'City', half: true },
			{ key: 'country', label: 'Country', half: true },
			{ key: 'note', label: 'Note', kind: 'area' }
		],
		build: (v) => {
			if (!v.first && !v.last && !v.org) return '';
			const address = [v.street, v.city, v.country].some(Boolean)
				? `;;${card(v.street)};${card(v.city)};;;${card(v.country)}`
				: '';
			return lines(
				'BEGIN:VCARD',
				'VERSION:3.0',
				`N:${card(v.last)};${card(v.first)};;;`,
				`FN:${card([v.first, v.last].filter(Boolean).join(' ') || v.org)}`,
				line('ORG', card(v.org)),
				line('TITLE', card(v.title)),
				line('TEL;TYPE=CELL', phone(v.phone)),
				line('TEL;TYPE=WORK', phone(v.work)),
				line('EMAIL', v.email.trim()),
				line('URL', normaliseUrl(v.site)),
				line('ADR', address),
				line('NOTE', card(v.note)),
				'END:VCARD'
			);
		}
	},
	email: {
		name: 'Email',
		fields: [
			{ key: 'to', label: 'To', kind: 'email', placeholder: 'hello@example.com', required: true },
			{ key: 'subject', label: 'Subject' },
			{ key: 'body', label: 'Message', kind: 'area' }
		],
		build: (v) =>
			v.to.trim() ? `mailto:${v.to.trim()}${query({ subject: v.subject, body: v.body })}` : ''
	},
	phone: {
		name: 'Call',
		fields: [
			{
				key: 'number',
				label: 'Phone number',
				kind: 'tel',
				placeholder: '+251 91 123 4567',
				required: true
			}
		],
		build: (v) => (digits(v.number) ? `tel:${phone(v.number)}` : '')
	},
	sms: {
		name: 'SMS',
		fields: [
			{
				key: 'number',
				label: 'Phone number',
				kind: 'tel',
				placeholder: '+251 91 123 4567',
				required: true
			},
			{ key: 'message', label: 'Message', kind: 'area' }
		],
		build: (v) => (digits(v.number) ? `SMSTO:${phone(v.number)}:${v.message}` : '')
	},
	whatsapp: {
		name: 'WhatsApp',
		fields: [
			{
				key: 'number',
				label: 'Number with country code',
				kind: 'tel',
				placeholder: '+251 91 123 4567',
				required: true
			},
			{ key: 'message', label: 'Message', kind: 'area' }
		],
		build: (v) =>
			digits(v.number) ? `https://wa.me/${digits(v.number)}${query({ text: v.message })}` : ''
	},
	event: {
		name: 'Event',
		fields: [
			{ key: 'title', label: 'Event name', required: true },
			{ key: 'start', label: 'Starts', kind: 'datetime-local', half: true, required: true },
			{ key: 'end', label: 'Ends', kind: 'datetime-local', half: true },
			{ key: 'place', label: 'Place' },
			{ key: 'notes', label: 'Details', kind: 'area' }
		],
		build: (v) =>
			v.title && v.start
				? lines(
						'BEGIN:VCALENDAR',
						'VERSION:2.0',
						'BEGIN:VEVENT',
						`SUMMARY:${card(v.title)}`,
						`DTSTART:${stamp(v.start)}`,
						line('DTEND', stamp(v.end)),
						line('LOCATION', card(v.place)),
						line('DESCRIPTION', card(v.notes)),
						'END:VEVENT',
						'END:VCALENDAR'
					)
				: ''
	},
	place: {
		name: 'Location',
		fields: [
			{
				key: 'lat',
				label: 'Latitude',
				kind: 'number',
				placeholder: '9.0108',
				half: true,
				required: true
			},
			{
				key: 'lng',
				label: 'Longitude',
				kind: 'number',
				placeholder: '38.7613',
				half: true,
				required: true
			}
		],
		build: (v) => (v.lat && v.lng ? `geo:${v.lat},${v.lng}` : '')
	},
	crypto: {
		name: 'Crypto',
		fields: [
			{
				key: 'coin',
				label: 'Currency',
				kind: 'select',
				options: [
					['bitcoin', 'Bitcoin'],
					['litecoin', 'Litecoin'],
					['dogecoin', 'Dogecoin']
				]
			},
			{ key: 'address', label: 'Wallet address', required: true },
			{ key: 'amount', label: 'Amount', kind: 'number' }
		],
		build: (v) =>
			v.address.trim()
				? `${v.coin || 'bitcoin'}:${v.address.trim()}${query({ amount: v.amount })}`
				: ''
	}
} satisfies Record<string, ContentType>;

export type ContentKey = keyof typeof CONTENT;
export type Content = { type: ContentKey; values: Record<ContentKey, Values> };

export function defaultContent(): Content {
	const values = Object.fromEntries(
		Object.entries(CONTENT as Record<string, ContentType>).map(([key, type]) => [
			key,
			Object.fromEntries(type.fields.map((f) => [f.key, f.options?.[0][0] ?? '']))
		])
	) as Content['values'];
	values.url.url = 'https://example.com';
	return { type: 'url', values };
}

export const payloadOf = (c: Content): string =>
	(CONTENT[c.type] ?? CONTENT.url).build(c.values[c.type]);
