import type { Loader } from 'astro/loaders';
import { fetchApproved } from './d1.ts';
import { guestbook } from './mode.ts';
import { samples } from './samples.ts';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readRows() {
	if (guestbook.mode === 'off') return [];
	if (guestbook.mode === 'sample') return samples;
	return fetchApproved(guestbook, { fetch, wait });
}

export const guestbookLoader: Loader = {
	name: 'guestbook',
	load: async ({ store, parseData }) => {
		// Read before clearing, so a failed read leaves the store as it was.
		const rows = await readRows();
		store.clear();
		for (const { created_at: createdAt, ...row } of rows) {
			const id = String(row.id);
			store.set({ id, data: await parseData({ id, data: { ...row, createdAt } }) });
		}
	},
};
