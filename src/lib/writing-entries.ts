import { getCollection, type CollectionEntry } from 'astro:content';
import type { WritingItem } from '../components/WritingList.astro';
import type { Locale } from '../i18n/locales';
import { writingPaths } from '../i18n/routes';
import { buildVisiblePieces, joinKinds, type WritingPiece } from './writing';

export type CaseStudy = WritingPiece<CollectionEntry<'caseStudies'>> & { kind: 'case-studies' };
export type Note = WritingPiece<CollectionEntry<'notes'>> & { kind: 'notes' };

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

/** Visible notes, newest first. Same rules as getCaseStudies(). */
export async function getNotes(): Promise<Note[]> {
	const { pieces, warnings } = buildVisiblePieces(await getCollection('notes'), { includeDrafts: !import.meta.env.PROD });
	warnings.forEach(warnOnce);
	return pieces.map((piece) => ({ ...piece, kind: 'notes' }));
}

/** Every visible piece, of any kind. Fails the build when two share a URL. */
export async function getAllWriting(): Promise<readonly (CaseStudy | Note)[]> {
	return joinKinds<CaseStudy | Note>(await getCaseStudies(), await getNotes());
}

/** Pieces as WritingList rows, in the same order. */
export function toWritingItems(pieces: readonly (CaseStudy | Note)[], locale: Locale): WritingItem[] {
	return pieces.map(({ entries, publishedAt, slugs }) => ({
		title: entries[locale].data.title,
		summary: entries[locale].data.listSummary,
		publishedAt,
		href: writingPaths(slugs)[locale],
	}));
}

/** True when the section has something to show. Without it, there is no Writing page and no link to it. */
export async function hasWriting(): Promise<boolean> {
	return (await getAllWriting()).length > 0;
}
