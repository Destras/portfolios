import { isLocale, locales, type Locale } from '../i18n/locales.ts';

/**
 * Rules of the Writing section (docs/adr/0003-writing-content-in-frontmatter.md). buildVisiblePieces() runs them in order:
 * pair the locales, validate, filter drafts, sort. Every function is pure: it takes readonly data and returns a new value.
 * No astro:* imports, so Node tests can run it. Pages read pieces through writing-entries.ts.
 */

/** Frontmatter of a piece in one locale (schema in src/content.config.ts). */
export interface WritingData {
	readonly title: string;
	readonly listSummary: string;
	readonly metaDescription?: string;
	readonly publishedAt: Date;
	readonly urlSlug?: string;
	readonly draft: boolean;
}

/** One Markdown file. The id is "{locale}/{name}". */
export interface WritingEntry {
	readonly id: string;
	readonly data: WritingData;
}

/** A piece with its file in every locale. */
export interface WritingPiece<E> {
	/** File name without extension, the same in every locale. */
	readonly name: string;
	readonly publishedAt: Date;
	readonly draft: boolean;
	/** urlSlug, or the file name when it's absent. */
	readonly slugs: Readonly<Record<Locale, string>>;
	readonly entries: Readonly<Record<Locale, E>>;
}

/** A piece that lacks its file in some locale. */
export interface IncompletePiece<E> {
	readonly name: string;
	readonly entries: readonly E[];
	readonly missing: readonly Locale[];
}

export interface Pairing<E> {
	readonly pieces: readonly WritingPiece<E>[];
	readonly incomplete: readonly IncompletePiece<E>[];
	/** Files that are not directly under a locale folder. */
	readonly misplaced: readonly E[];
}

/** "es/caso" → { locale: 'es', name: 'caso' }. null when the file is not directly under a locale folder. */
function parseId(id: string): { locale: Locale; name: string } | null {
	const [locale, name, ...deeper] = id.split('/');
	return isLocale(locale) && name && deeper.length === 0 ? { locale, name } : null;
}

function byLocale<T>(valueFor: (locale: Locale) => T): Record<Locale, T> {
	return Object.fromEntries(locales.map((locale) => [locale, valueFor(locale)])) as Record<Locale, T>;
}

/** Values that appear more than once, each listed once. */
function repeated(values: readonly string[]): readonly string[] {
	return [...new Set(values.filter((value, i) => values.indexOf(value) !== i))];
}

/** Pairs: joins the files that share a name across locales, and sets apart the ones that can't be joined. */
export function pairByLocale<E extends WritingEntry>(entries: readonly E[]): Pairing<E> {
	const names = [...new Set(entries.flatMap((entry) => parseId(entry.id)?.name ?? []))];
	const groups = names.map((name) => {
		const find = (locale: Locale) => entries.find((entry) => entry.id === `${locale}/${name}`);
		return { name, find, missing: locales.filter((locale) => !find(locale)) };
	});

	return {
		pieces: groups
			.filter(({ missing }) => missing.length === 0)
			.map(({ name, find }) => {
				const files = byLocale((locale) => find(locale)!);
				const { publishedAt, draft } = files[locales[0]].data;
				return { name, publishedAt, draft, slugs: byLocale((locale) => files[locale].data.urlSlug ?? name), entries: files };
			}),
		incomplete: groups
			.filter(({ missing }) => missing.length > 0)
			.map(({ name, find, missing }) => ({ name, missing, entries: locales.flatMap((locale) => find(locale) ?? []) })),
		misplaced: entries.filter((entry) => parseId(entry.id) === null),
	};
}

/** A one-locale piece whose files are all drafts is still being written: a warning, not a problem. */
function isInProgress({ entries }: IncompletePiece<WritingEntry>): boolean {
	return entries.every((entry) => entry.data.draft);
}

function describeMissing({ name, missing }: IncompletePiece<WritingEntry>): string {
	return `"${name}" is missing ${missing.join(', ')}`;
}

/** Pieces that would get the same page. URLs are flat, so this also applies across kinds of piece. */
function findSlugClashes(pieces: readonly WritingPiece<unknown>[]): readonly string[] {
	return locales.flatMap((locale) =>
		repeated(pieces.map(({ slugs }) => slugs[locale])).map((slug) => {
			const owners = pieces.filter(({ slugs }) => slugs[locale] === slug).map(({ name }) => `"${name}"`);
			return `${owners.join(' and ')} share the ${locale} URL slug "${slug}"`;
		}),
	);
}

function throwOnProblems(problems: readonly string[]): void {
	if (problems.length > 0) throw new Error(`Writing check failed:\n${problems.join('\n')}`);
}

/** Validates: every reason the build must fail, drafts included. Empty when all is well. */
export function findProblems({ pieces, incomplete, misplaced }: Pairing<WritingEntry>): readonly string[] {
	const differs = (piece: WritingPiece<WritingEntry>, valueOf: (data: WritingData) => unknown) =>
		new Set(locales.map((locale) => valueOf(piece.entries[locale].data))).size > 1;

	return [
		...misplaced.map(({ id }) => `"${id}" is not directly under a locale folder (${locales.join(', ')})`),
		...incomplete.filter((piece) => !isInProgress(piece)).map(describeMissing),
		...pieces.filter((piece) => differs(piece, (data) => data.draft)).map(({ name }) => `"${name}" has a different draft value per locale`),
		...pieces
			.filter((piece) => differs(piece, (data) => data.publishedAt.getTime()))
			.map(({ name }) => `"${name}" has a different publishedAt per locale`),
		...findSlugClashes(pieces),
	];
}

/** Drafts written in one locale only, as messages for the author. They are not shown until every locale exists. */
export function findDraftsInProgress({ incomplete }: Pairing<WritingEntry>): readonly string[] {
	return incomplete.filter(isInProgress).map((piece) => `Writing: draft ${describeMissing(piece)}, so it is not shown yet`);
}

/** Filters: drafts are left out unless `includeDrafts`. */
export function filterVisible<E>(
	pieces: readonly WritingPiece<E>[],
	{ includeDrafts }: { readonly includeDrafts: boolean },
): readonly WritingPiece<E>[] {
	return pieces.filter(({ draft }) => includeDrafts || !draft);
}

/** Sorts by publication date, newest first, into a new list. */
export function sortNewestFirst<E>(pieces: readonly WritingPiece<E>[]): readonly WritingPiece<E>[] {
	return pieces.toSorted((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
}

/**
 * From the raw files of a collection to the pieces the site shows, plus warnings for the author.
 * Throws one error listing every problem, so the build fails instead of shipping half a piece.
 */
export function buildVisiblePieces<E extends WritingEntry>(
	entries: readonly E[],
	options: { readonly includeDrafts: boolean },
): { readonly pieces: readonly WritingPiece<E>[]; readonly warnings: readonly string[] } {
	const pairing = pairByLocale(entries);
	throwOnProblems(findProblems(pairing));

	return {
		pieces: sortNewestFirst(filterVisible(pairing.pieces, options)),
		warnings: findDraftsInProgress(pairing),
	};
}

/** Joins every kind of piece into one list. Throws when two of them share a URL, which buildVisiblePieces() can't see across collections. */
export function joinKinds<P extends WritingPiece<unknown>>(...kinds: readonly (readonly P[])[]): readonly P[] {
	const pieces = kinds.flat();
	throwOnProblems(findSlugClashes(pieces));
	return pieces;
}

/** The pieces picked by hand in `featuredWriting` (src/data/home.ts), in that order. Throws on a name with no published piece, so the build fails. */
export function pickPieces<P extends { readonly name: string }>(pieces: readonly P[], names: readonly string[]): readonly P[] {
	return names.map((name) => {
		const piece = pieces.find((candidate) => candidate.name === name);
		if (!piece) throw new Error(`Writing: "${name}" is not a published piece. Fix or remove it in featuredWriting (src/data/home.ts)`);
		return piece;
	});
}

/** "dic 2026" / "Dec 2026". UTC, because a frontmatter date is midnight UTC: local time would show the day before. */
export function formatMonth(date: Date, locale: Locale): string {
	return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** YYYY-MM-DD for `<time datetime>`. */
export function isoDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}
