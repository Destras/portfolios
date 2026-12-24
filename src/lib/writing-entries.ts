import { getCollection, type CollectionEntry } from 'astro:content';
import type { WritingItem } from '../components/WritingList.astro';
import type { Locale } from '../i18n/locales';
import { writingPaths } from '../i18n/routes';
import { buildVisiblePieces, type WritingPiece } from './writing';

export type CaseStudy = WritingPiece<CollectionEntry<'caseStudies'>> & { kind: 'case-studies' };

/** Every page header reads the collection, so each warning is printed once per process. */
const warned = new Set<string>();
function warnOnce(message: string) {
	if (warned.has(message)) return;
	warned.add(message);
	console.warn(message);
}

/**
 * Visible case studies, newest first: drafts included in `astro dev`, left out of a build. The only way to read
 * the collection: going through it is what makes a broken locale pair fail the build (ADR 0003).
 */
export async function getCaseStudies(): Promise<CaseStudy[]> {
	const { pieces, warnings } = buildVisiblePieces(await getCollection('caseStudies'), { includeDrafts: !import.meta.env.PROD });
	warnings.forEach(warnOnce);
	return pieces.map((piece) => ({ ...piece, kind: 'case-studies' }));
}

/** Case studies as WritingList rows, in the same order. */
export function toWritingItems(pieces: readonly CaseStudy[], locale: Locale): WritingItem[] {
	return pieces.map(({ entries, publishedAt, slugs }) => ({
		title: entries[locale].data.title,
		summary: entries[locale].data.listSummary,
		publishedAt,
		href: writingPaths(slugs)[locale],
	}));
}

/** True when the section has something to show. Without it, there is no Writing page and no link to it. Notes will count here too. */
export async function hasWriting(): Promise<boolean> {
	return (await getCaseStudies()).length > 0;
}
