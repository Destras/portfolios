/**
 * Which entries the About page's featured work shows, in order. The home has its own, shorter list (home.ts).
 * Facts and prose come from the collections (src/data/*.json) through WorkList.
 * The clinical row keeps its own copy ("Freelance" + a longer summary) from the dictionary.
 */
import type { Dictionary } from '../i18n/types';
import type { WorkRef } from '../components/WorkList.astro';

export function aboutWorkRefs(t: Dictionary): WorkRef[] {
	return [
		{ kind: 'projects', id: 'plataforma-clinica', ...t.about.work.clinical },
		{ kind: 'experiences', id: 'harness' },
		{ kind: 'experiences', id: 'split-io' },
	];
}
