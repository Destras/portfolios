import { getCollection } from 'astro:content';
import { sortNewest, type Signature } from './list';
import { hasGuestbook } from './mode';

/** Approved signatures, newest first. The collection is not read while the guestbook is off: Astro warns when it is empty. */
export async function getSignatures(): Promise<Signature[]> {
	if (!hasGuestbook) return [];
	return sortNewest((await getCollection('guestbook')).map(({ data }) => data));
}
