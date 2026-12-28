import type { ColorToken, LayoutToken, TextSizeToken } from '../data/styleguide';
import type { PageKey } from '../components/pages/sectionPages';
import type { SectionKey } from './routes';

/** Copy that replaces a collection entry's org and summary in the home's featured work (src/data/home.ts). */
export interface WorkOverride {
	org: string;
	summary: string;
}

export interface PageMeta {
	title: string;
	description: string;
}

/** Sections without a page in `sectionPages`: they render the noindex placeholder. */
export type PlaceholderKey = Exclude<SectionKey, PageKey>;

/** One colophon row: layer, technology and why (design doc §8.12 DataTable columns). */
export interface ColophonRow {
	layer: string;
	tech: string;
	why: string;
}

/** One Uses row: category, item and note (design doc §8.12 DataTable columns). */
export interface UsesRow {
	cat: string;
	item: string;
	note: string;
}

/** A titled paragraph in the About "What I value" section. */
export interface ValueItem {
	title: string;
	body: string;
}

/** One fact-list row on the About page: label and value. */
export interface Fact {
	label: string;
	value: string;
}

/** A sentence with one inline link: `before` + link + `after`. */
export interface InlineLink {
	before: string;
	link: string;
	after: string;
}

/** A /now list item: an optional bold name, then the text. */
export interface NowItem {
	name?: string;
	text: string;
}

/** An external link (opens in a new tab). */
export interface ExternalLink {
	label: string;
	href: string;
}

/** Every piece of prose on the site. Facts (names, values, tokens) stay out of it. */
export interface Dictionary {
	/** Chrome shared by every page: skip link, header and footer. */
	site: {
		skipLink: string;
		/** aria-label of the main nav. */
		navLabel: string;
		/** aria-label of the language switch. */
		langLabel: string;
		/** Header theme and mode selector. Theme names are proper nouns and live in src/scripts/appearance.ts. */
		appearance: {
			/** Prefix of the button's accessible name ("Apariencia: Salvia · Día"). */
			label: string;
			theme: string;
			mode: string;
			day: string;
			night: string;
		};
		nav: {
			about: string;
			projects: string;
			writing: string;
		};
		footer: {
			cv: string;
			now: string;
			uses: string;
			guestbook: string;
			colophon: string;
			changelog: string;
			styleguide: string;
			/** Visually hidden, appended to links that open in a new tab. Starts with a space. */
			newTab: string;
			/** Written by hand: it means the content changed, not that the site was deployed. */
			updated: string;
			signoff: string;
			/** Reads "<rating label> A+ 0.04 <before> CO₂ <after>". The label is visually hidden. */
			carbon: { ratingLabel: string; before: string; after: string };
		};
	};
	/** Placeholder pages: the title is also the h1. */
	pages: Record<PlaceholderKey, PageMeta>;
	/** Projects page (design/pages/projects.md). Its rows live in the `projects` and `experiences` collections. */
	projects: {
		meta: PageMeta;
		/** The page's h1. */
		title: string;
		projectsHeading: string;
		experienceHeading: string;
	};
	/** Writing section (ADR 0003). The pieces live in src/content/case-studies and src/content/notes. */
	writing: {
		meta: PageMeta;
		/** The page's h1. */
		title: string;
		caseStudiesHeading: string;
		notesHeading: string;
		/** Shown on a piece whose frontmatter has `aiTranslated: true`. */
		aiTranslatedNotice: string;
		/** Heading of the summary at the top of a piece. */
		tldrHeading: string;
		/** Back link above the h1 of a piece. */
		back: string;
	};
	/** 404 page (design/pages/404.md). Only EN renders (D-404-7); ES keeps the type symmetric. */
	notFound: {
		meta: { title: string };
		/** The page's h1. */
		title: string;
		/** Precedes the missing path, which the page script appends as <code>. */
		pathPrefix: string;
		intro: string;
		/** Label of the home row. The other rows reuse site.nav. */
		home: string;
	};
	/** Project and experience detail pages (design/pages/work-detail.md). Bodies live in src/content/**. */
	workDetail: {
		/** Back link above the h1, to the projects page. */
		back: string;
		/** FactSheet labels (D-W13). */
		facts: {
			role: string;
			duration: string;
			stack: string;
			status: string;
			stakeholders: string;
		};
	};
	/** Home: the pitch, featured writing and featured work (design/pages/home.md). */
	home: {
		meta: PageMeta;
		/** The page's h1. */
		title: string;
		/** One string per paragraph. The tuple length keeps ES and EN in step. */
		lead: readonly [string, string];
		/** Availability line under the lead (audit 2026-11-27, item 4). */
		availability: string;
		writing: {
			heading: string;
			/** Link next to the heading, to the Writing page. */
			allLink: string;
		};
		work: {
			heading: string;
			/** Link next to the heading, to the projects page. */
			allLink: string;
		};
	};
	/** About: the profile details that used to be on the home (design/pages/about.md). */
	about: {
		meta: PageMeta;
		eyebrow: string;
		/** The page's h1. */
		title: string;
		/** One string per paragraph. The tuple length keeps ES and EN in step. */
		lead: readonly [string, string];
		howIWork: {
			heading: string;
			/** One string per paragraph, any number. tests/dist.test.mjs checks that ES and EN have the same count. */
			body: readonly string[];
		};
		/** One column per item on wide screens. The tuple length keeps ES and EN in step. */
		values: {
			heading: string;
			items: readonly [ValueItem, ValueItem, ValueItem];
		};
		/** h2 above the facts. */
		factsHeading: string;
		/** Same order in both locales. The tuple length keeps ES and EN in step. */
		facts: readonly [Fact, Fact, Fact, Fact, Fact];
		/** Sentence right above the buttons, leading into them. */
		closing: string;
		actions: {
			email: string;
			cv: string;
		};
	};
	uses: {
		/** The description is the lead (design doc §9.3). */
		meta: PageMeta;
		/** The page's h1. */
		title: string;
		/** The AI line, shown as the PageTitle lead. */
		lead: string;
		table: {
			/** Visually hidden caption. */
			caption: string;
			cat: string;
			item: string;
			note: string;
		};
		/** Same order in both locales. The tuple length keeps ES and EN in step. */
		rows: readonly [UsesRow, UsesRow, UsesRow, UsesRow, UsesRow, UsesRow];
	};
	/** Now page (design/pages/now.md). */
	now: {
		meta: PageMeta;
		/** The page's h1. */
		title: string;
		/** Update line under the h1: `{label} {date} · {place}`. The date's ISO value lives in NowPage.astro. */
		updated: {
			label: string;
			date: string;
			place: string;
		};
		/**
		 * Block counts are tuples so ES and EN keep the same number of items. Any length works, including `readonly []`:
		 * NowPage skips a list block with no items and a paragraph block (work, openTo) with an empty body.
		 */
		work: { heading: string; body: string };
		building: { heading: string; items: readonly [NowItem] };
		learning: { heading: string; items: readonly [NowItem] };
		offline: { heading: string; items: readonly [NowItem, NowItem, NowItem] };
		/** Links to Wikipedia in the page's language. */
		films: { heading: string; items: readonly [ExternalLink, ExternalLink, ExternalLink] };
		openTo: { heading: string; body: string };
		/** Closing line: the link goes to nownownow.com/about (external, new tab). */
		closing: InlineLink;
	};
	colophon: {
		meta: PageMeta;
		/** The page's h1. */
		title: string;
		lead: string;
		table: {
			/** Visually hidden caption. */
			caption: string;
			layer: string;
			tech: string;
			why: string;
		};
		/** Same order in both locales. The tuple length keeps ES and EN in step. */
		rows: readonly [ColophonRow, ColophonRow, ColophonRow, ColophonRow, ColophonRow, ColophonRow, ColophonRow, ColophonRow, ColophonRow];
		/** Closing line: link to the styleguide. */
		styleguide: InlineLink;
		/** Closing line: link to the source on GitHub (external, new tab). */
		source: InlineLink;
	};
	/** Changelog page. Its entries live in src/data/changelog.json. */
	changelog: {
		meta: PageMeta;
		/** The page's h1. */
		title: string;
		lead: string;
	};
	/** Guestbook page (docs/specs/guestbook-dev-spec.md §10). The signatures live in D1. */
	guestbook: {
		meta: PageMeta;
		/** The page's h1. */
		title: string;
		lead: string;
		/** The button on the list that leads to the sign page. */
		cta: string;
		/** The sign page, under the guestbook: {guestbook}/sign/. */
		sign: {
			meta: PageMeta;
			/** The link back to the list. */
			back: string;
			/** The page's h1. */
			title: string;
			lead: string;
		};
		fields: { name: string; note: string; notePlaceholder: string; country: string; noCountryOption: string; website: string };
		send: string;
		sending: string;
		/** Spoken by screen readers near the limit. Has {n}. */
		charactersLeft: string;
		/** Used when exactly one is left. */
		characterLeft: string;
		errors: {
			nameRequired: string;
			nameTooLong: string;
			noteRequired: string;
			noteTooLong: string;
			countryInvalid: string;
			websiteInvalid: string;
			repeated: string;
			rateLimited: string;
			failed: string;
		};
		/** Replaces the whole sign page after sending. */
		thanks: {
			title: string;
			message: string;
			/** The button that leads back to the list. */
			back: string;
		};
		noScript: string;
		/** The link goes to Cloudflare's Turnstile Privacy Addendum (external, new tab). */
		privacy: InlineLink;
		listHeading: string;
		/** Replaces the list when there are no signatures. */
		empty: string;
		/** `one` and `many` are spoken by screen readers. `many` has {n}. */
		filter: { label: string; all: string; none: string; one: string; many: string };
		removal: { text: string; link: string };
	};
	styleguide: {
		meta: PageMeta;
		intro: string;
		color: {
			heading: string;
			lead: string;
			contrastHeading: string;
			/** Column headers of the contrast tables. */
			pair: string;
			minimum: string;
			light: string;
			dark: string;
		};
		colorUse: Record<ColorToken, string>;
		typography: {
			heading: string;
			lead: string;
			weightSample: string;
			arrowSample: string;
			scaleHeading: string;
			scaleSample: string;
			leadingHeading: string;
		};
		textSizeUse: Record<TextSizeToken, string>;
		spacing: {
			heading: string;
			lead: string;
		};
		elements: {
			heading: string;
			lead: string;
			sectionTitle: string;
			caseTitle: string;
			problemLabel: string;
			/** Text before the inline link. */
			problemBody: string;
			linkText: string;
			/** Text after the inline link. */
			linkAfter: string;
			listItems: readonly [string, string];
			tableCaption: string;
			tableCategory: string;
			tableItem: string;
		};
		shape: {
			heading: string;
			focusLabel: string;
			/** Followed by the focus token names in parentheses. */
			focusCaption: string;
		};
		layoutUse: Record<LayoutToken, string>;
	};
}
