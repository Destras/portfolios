import { z } from 'astro/zod';
import type { Locale } from '../i18n/locales.ts';
import { routes, type SectionKey } from '../i18n/routeMap.ts';

/**
 * Rules of the changelog (docs/superpowers/plans/2026-12-22-changelog-page.md). The entries live in src/data/changelog.json.
 * Not a content collection: Astro's file() loader only warns about a repeated id, and here every problem must fail the build.
 * No astro:* imports, so Node tests can run it. Pages read entries through changelog-entries.ts.
 */

const localized = z.object({ es: z.string().min(1), en: z.string().min(1) }).strict();

export function isSectionKey(to: string): to is SectionKey {
	return Object.hasOwn(routes, to);
}

const entrySchema = z
	.object({
		/** major.minor.patch, written by hand: not tied to git tags or package.json. */
		version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/, 'must be major.minor.patch'),
		/** YYYY-MM-DD. */
		publishedAt: z.iso.date(),
		title: localized,
		description: localized,
		/** `to` is a section key of src/i18n/routeMap.ts or an https URL. */
		link: z
			.object({
				to: z.string().refine((to) => isSectionKey(to) || (to.startsWith('https://') && URL.canParse(to)), 'must be a section key or an https URL'),
				label: localized,
			})
			.strict()
			.optional(),
	})
	.strict();

export type ChangelogEntry = z.infer<typeof entrySchema>;

/** Newest version first. Part by part as numbers, so 1.10.0 is newer than 1.9.0. */
function compareNewestFirst(a: ChangelogEntry, b: ChangelogEntry): number {
	const [x, y] = [a, b].map(({ version }) => version.split('.').map(Number));
	return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
}

/** From the raw JSON to the entries the page shows, newest version first. Throws on any problem, so the build fails. */
export function parseChangelog(raw: unknown): ChangelogEntry[] {
	const entries = z.array(entrySchema).parse(raw).toSorted(compareNewestFirst);

	const problems = entries.slice(1).flatMap((older, i) => {
		const newer = entries[i];
		if (newer.version === older.version) return `${newer.version} is repeated`;
		// ISO dates compare as text.
		return newer.publishedAt < older.publishedAt ? `${newer.version} is dated before ${older.version}` : [];
	});
	if (problems.length > 0) throw new Error(`Changelog check failed:\n${problems.join('\n')}`);

	return entries;
}

/** "22 dic 2026" / "Dec 22, 2026". UTC, because a date-only ISO string is midnight UTC: local time would show the day before. */
export function formatDay(iso: string, locale: Locale): string {
	return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
}
