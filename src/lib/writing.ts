import { isLocale, locales, type Locale } from '../i18n/locales.ts';

/**
 * Pure logic of the Writing section (docs/adr/0003-writing-content-in-frontmatter.md): pairing, validation, drafts,
 * order and dates. No astro:* imports, so Node tests can run it. Pages read pieces through writing-entries.ts.
 */

/** Frontmatter of a piece in one locale (schema in src/content.config.ts). */
export interface WritingData {
	title: string;
	summary: string;
	metaDescription?: string;
	publishedAt: Date;
	urlSlug?: string;
	draft: boolean;
}

export interface WritingPiece<E> {
	/** File name without extension, the same in every locale. */
	name: string;
	publishedAt: Date;
	/** urlSlug, or the file name when it's absent. */
	slugs: Record<Locale, string>;
	entries: Record<Locale, E>;
}

/**
 * Joins the entries of a collection ("es/{name}", "en/{name}") into bilingual pieces, newest first.
 * Throws one error listing every problem, so the build fails instead of shipping half a piece.
 * A draft that exists in one locale only is still being written: it is skipped and reported through `warn`.
 * Complete drafts are validated too, then left out unless `includeDrafts`.
 */
export function pairWriting<E extends { id: string; data: WritingData }>(
	entries: readonly E[],
	{ includeDrafts, warn = () => {} }: { includeDrafts: boolean; warn?: (message: string) => void },
): WritingPiece<E>[] {
	const problems: string[] = [];
	const byName = new Map<string, Partial<Record<Locale, E>>>();

	for (const entry of entries) {
		const [locale, ...rest] = entry.id.split('/');
		if (!isLocale(locale) || rest.length !== 1) {
			problems.push(`"${entry.id}" is not directly under a locale folder (${locales.join(', ')})`);
			continue;
		}
		byName.set(rest[0], { ...byName.get(rest[0]), [locale]: entry });
	}

	const pieces: WritingPiece<E>[] = [];
	for (const [name, found] of byName) {
		const missing = locales.filter((l) => !found[l]);
		if (missing.length > 0) {
			const message = `"${name}" is missing ${missing.join(', ')}`;
			if (Object.values(found).every((e) => e.data.draft)) warn(`Writing: draft ${message}, so it is not shown yet`);
			else problems.push(message);
			continue;
		}
		const full = found as Record<Locale, E>;
		const all = locales.map((l) => full[l].data);
		const [first] = all;
		if (all.some((d) => d.draft !== first.draft)) problems.push(`"${name}" has a different draft value per locale`);
		if (all.some((d) => d.publishedAt.getTime() !== first.publishedAt.getTime()))
			problems.push(`"${name}" has a different publishedAt per locale`);
		const slugs = Object.fromEntries(locales.map((l) => [l, full[l].data.urlSlug ?? name])) as Record<Locale, string>;
		pieces.push({ name, publishedAt: first.publishedAt, slugs, entries: full });
	}

	for (const l of locales) {
		const owners = new Map<string, string>();
		for (const { name, slugs } of pieces) {
			const owner = owners.get(slugs[l]);
			if (owner) problems.push(`"${owner}" and "${name}" share the ${l} URL slug "${slugs[l]}"`);
			else owners.set(slugs[l], name);
		}
	}

	if (problems.length > 0) throw new Error(`Writing check failed:\n${problems.join('\n')}`);

	return pieces
		.filter((p) => includeDrafts || !p.entries[locales[0]].data.draft)
		.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
}

/** "dic 2026" / "Dec 2026". UTC, because a frontmatter date is midnight UTC: local time would show the day before. */
export function formatMonth(date: Date, locale: Locale): string {
	return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** YYYY-MM-DD for `<time datetime>`. */
export function isoDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}
