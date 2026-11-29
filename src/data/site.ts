/**
 * Owner facts: the single home of identity data. Not prose, so it stays out of the dictionary.
 * No `astro:*` imports, so Node and astro.config.mjs can import it.
 */
export interface SocialProfile {
	label: string;
	href: string;
}

export interface Site {
	/** Origin, no trailing slash. */
	url: string;
	name: string;
	/** JSON-LD `jobTitle` of the home page. */
	jobTitle: string;
	/** JSON-LD `address` of the home page. */
	address: { locality: string; country: string };
	email: string;
	/** Both locales link the EN CV (owner decision 2026-11-27). The old /cv-en.pdf 301s here (public/_redirects). `null` = no CV: links are not rendered. */
	cvHref: string | null;
	/** External profiles: footer links and the JSON-LD `sameAs` of the home page. */
	socialProfiles: readonly SocialProfile[];
	/** JSON-LD `knowsAbout` of the home page. Same list as the home "Herramientas" / "Tools" fact. */
	knowsAbout: readonly string[];
	sourceRepo: string;
	/** Manifest theme color: Salvia's day accent (oklch(0.4176 0.0943 142.54)) as hex. */
	themeColor: string;
}

export const site: Site = {
	url: 'https://juaniw.com',
	name: 'Juan Ignacio Werkalec',
	jobTitle: 'Senior Full-Stack Engineer',
	address: { locality: 'Rosario', country: 'AR' },
	email: 'juan.werkalec+contactame@gmail.com',
	cvHref: '/juan-ignacio-werkalec-fullstack-engineer-en.pdf',
	socialProfiles: [
		{ label: 'LinkedIn', href: 'https://www.linkedin.com/in/juan-ignacio-werkalec/' },
		{ label: 'GitHub', href: 'https://github.com/Destras' },
	],
	knowsAbout: ['TypeScript', 'React', 'Next.js', 'Node.js', 'GraphQL', 'Supabase'],
	sourceRepo: 'https://github.com/Destras/portfolios',
	themeColor: '#2a5927',
};
