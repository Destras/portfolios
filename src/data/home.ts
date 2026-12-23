/**
 * What the home features, in order. The About page has its own work list (about.ts).
 */
import type { Dictionary } from '../i18n/types';
import type { WorkRef } from '../components/WorkList.astro';

/**
 * Case studies under "Escritos destacados", by file name in src/content/case-studies/{locale}/.
 * An empty list hides the section. A name with no published piece fails the build.
 */
export const featuredWriting: readonly string[] = ['construir-en-la-ui-vieja'];

/**
 * Entries under "Trabajo destacado". Facts and prose come from the collections (src/data/*.json) through WorkList.
 * An entry may spread a home override from the dictionary (t.home.work.<key>).
 */
export function featuredRefs(t: Dictionary): WorkRef[] {
	return [
		{ kind: 'experiences', id: 'harness' },
		{ kind: 'experiences', id: 'split-io' },
	];
}
