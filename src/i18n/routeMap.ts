import { locales, type Locale } from './locales.ts';

/**
 * The translated route map, with no `astro:*` imports so astro.config.mjs (sitemap filter) and Node tests can read it.
 * src/i18n/routes.ts re-exports these and builds the URL helpers on top. Keys are internal ids, never URLs.
 * `satisfies` fails the type check if a section is missing a locale.
 */
export const routes = {
	about: { es: 'about', en: 'about' },
	projects: { es: 'proyectos', en: 'projects' },
	/** Built and linked only when it has something to show: hasWriting() in src/lib/writing-entries.ts. */
	writing: { es: 'escritos', en: 'writing' },
	now: { es: 'now', en: 'now' },
	uses: { es: 'uses', en: 'uses' },
	/** Built and linked only when it is configured: hasGuestbook in src/lib/guestbook/mode.ts. */
	guestbook: { es: 'guestbook', en: 'guestbook' },
	colophon: { es: 'colofon', en: 'colophon' },
	/** Built and linked only when it has entries: hasChangelog in src/lib/changelog-entries.ts. */
	changelog: { es: 'changelog', en: 'changelog' },
	styleguide: { es: 'styleguide', en: 'styleguide' },
} as const satisfies Record<string, Record<Locale, string>>;

export type SectionKey = keyof typeof routes;

/**
 * Base segment of each kind of work detail page: /es/proyectos/{slug}/, /es/experiencia/{slug}/.
 * Not part of `routes`, so no section page is generated for them (/es/experiencia/ is a 404, D-W3).
 * Keys are the JSON collection names in src/content.config.ts.
 */
export const detailBases = {
	projects: routes.projects,
	experiences: { es: 'experiencia', en: 'experience' },
} as const satisfies Record<string, Record<Locale, string>>;

/** The signing page hangs from the guestbook with the same slug in both languages: /es/guestbook/sign/. Kept out of search. */
export const GUESTBOOK_SIGN_SLUG = 'sign';

/** Sections that are built and linked but kept out of search: `noindex` and left out of the sitemap. */
export const unindexedSections: readonly SectionKey[] = ['styleguide'];

/** Paths of the unindexed pages in every locale, as the sitemap sees them: the sections above and the guestbook sign page. */
export function unindexedPaths(): string[] {
	const sections = unindexedSections.flatMap((key) => locales.map((locale) => `/${locale}/${routes[key][locale]}/`));
	const signPages = locales.map((locale) => `/${locale}/${routes.guestbook[locale]}/${GUESTBOOK_SIGN_SLUG}/`);
	return [...sections, ...signPages];
}
