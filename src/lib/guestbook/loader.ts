import type { Loader } from 'astro/loaders';
import type { GuestbookMode } from './config.ts';
import type { SignatureRow } from './d1.ts';
import { samples } from './samples.ts';

type OnMode = Extract<GuestbookMode, { mode: 'on' }>;

/** Fills the collection. The mode and the reader come from content.config.ts, so Node can test this. */
export function guestbookLoader(mode: GuestbookMode, readApproved: (config: OnMode) => Promise<SignatureRow[]>): Loader {
	async function readRows() {
		if (mode.mode === 'off') return [];
		if (mode.mode === 'sample') return samples;
		return readApproved(mode);
	}

	return {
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
}
