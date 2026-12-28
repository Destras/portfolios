import type { SignatureRow } from './d1.ts';

/** Made-up rows for `astro dev` and the sample build. Every name starts with "Sample" so a test can find them in dist/. */
export const samples: SignatureRow[] = [
	{
		id: 1,
		name: 'Sample Ana',
		country: 'AR',
		note: 'Me gustó leer cómo decidís. Volveré por más.',
		website: 'https://example.com/',
		created_at: '2026-10-03T12:00:00.000Z',
	},
	{
		id: 2,
		name: 'Sample Bruno',
		country: null,
		note: 'Signing from nowhere in particular.',
		website: null,
		created_at: '2026-11-08T09:30:00.000Z',
	},
	{
		id: 3,
		name: 'Sample Carla',
		country: 'ES',
		note: 'This <b>hi</b> must show as text, not as bold.',
		website: null,
		created_at: '2026-11-21T18:45:00.000Z',
	},
	{
		id: 4,
		name: 'Sample Diego',
		country: 'UY',
		note: 'Saludos desde el otro lado del río. 👋',
		website: 'https://example.com/diego',
		created_at: '2026-11-21T18:45:00.000Z',
	},
	{
		id: 5,
		// 40 characters, the name limit.
		name: 'Sample Maximiliano Fernández de la Fuent',
		country: 'AR',
		note: 'A name as long as the form allows.',
		website: null,
		created_at: '2026-12-02T07:10:00.000Z',
	},
	{
		id: 6,
		name: 'Sample Emi',
		country: 'JP',
		// 280 characters without spaces, the note limit: it has to wrap.
		note: `${'Sample'.repeat(46)}Wrap`,
		website: null,
		created_at: '2026-12-20T22:05:00.000Z',
	},
];
