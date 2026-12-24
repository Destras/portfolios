import type { Dictionary } from './types';

export const en: Dictionary = {
	site: {
		skipLink: 'Skip to content',
		navLabel: 'Main',
		langLabel: 'Language',
		appearance: { label: 'Appearance', theme: 'Theme', mode: 'Mode', day: 'Day', night: 'Night' },
		nav: {
			about: 'About',
			projects: 'Projects',
			writing: 'Writing',
		},
		footer: {
			cv: 'Résumé',
			now: 'Now',
			uses: 'Uses',
			colophon: 'Colophon',
			changelog: 'Changelog',
			styleguide: 'Styleguide',
			newTab: ' (opens in a new tab)',
			updated: 'Updated November 2026',
			signoff: 'From Rosario, with love.',
			carbon: { ratingLabel: 'Carbon rating', before: 'g of', after: 'per visit' },
		},
	},
	pages: {},
	projects: {
		meta: {
			title: 'Projects',
			description: 'Projects and experience of Juan Ignacio Werkalec, senior full-stack engineer: a freelance clinical platform and roles at Harness, Split.io and MangooDev.',
		},
		title: 'Projects',
		projectsHeading: 'Freelance projects',
		experienceHeading: 'Experience',
	},
	writing: {
		meta: {
			title: 'Writing',
			description: 'Case studies and notes by Juan Ignacio Werkalec on technical decisions, trade-offs and what I learned along the way.',
		},
		title: 'Writing',
		caseStudiesHeading: 'Case studies',
		aiTranslatedNotice: 'This page was translated from Spanish by an AI and I haven’t reviewed it yet. A reviewed version is coming soon.',
		tldrHeading: 'TL;DR',
		back: '← Writing',
	},
	notFound: {
		meta: { title: '404' },
		title: "This page doesn't exist.",
		pathPrefix: "I couldn't find",
		intro: 'The link may be broken, or the page may have moved. You can keep going from here:',
		home: 'Home',
	},
	workDetail: {
		back: '← Projects',
		facts: {
			role: 'Role',
			duration: 'Duration',
			stack: 'Stack',
			status: 'Status',
			stakeholders: 'Stakeholders',
		},
	},
	home: {
		meta: {
			title: 'Senior Full-Stack Engineer, UI-first',
			description: 'Senior full-stack engineer, UI-first, in Rosario and remote. I take ambiguous features from idea to production with TypeScript, React and Next.js.',
		},
		title: 'Senior full-stack engineer, UI-first. I take ambiguous features from idea to production.',
		lead: [
			'I help teams turn ambiguous, complex ideas into clean, fast and reliable user experiences.',
			'I focus on frontend architecture, performance and closing the product gaps that separate just another UI from a memorable one.',
		],
		availability: 'Open to senior frontend / full-stack roles — remote.',
		writing: {
			heading: 'Featured writing',
			allLink: 'All writing',
		},
		work: {
			heading: 'Featured work',
			allLink: 'All projects',
		},
	},
	about: {
		meta: {
			title: 'About',
			description: 'Who I am and what I do: Juan Ignacio Werkalec, senior full-stack engineer, UI-first, in Rosario and remote. Experience, tools and how to reach me.',
		},
		eyebrow: 'Rosario, and remote',
		title: 'I like the stretch between "we have an idea" and "it\'s working": sorting out what\'s scattered until there\'s a plan people can trust.',
		lead: [
			'I\'ve been building software for six years, most of them polishing user experiences as a UI engineer on systems where reliability, maintainability and customer trust mattered. I care about creating interfaces that look simple on the outside, even when the systems behind them aren\'t.',
			'Lately I\'ve found myself working at the intersection of product and engineering: closing product gaps and making sure the user experience lives up to the product.',
		],
		howIWork: {
			heading: 'How I work',
			body: [
				'Building isn\'t the bottleneck anymore: with a single sentence we can create a feature in the morning and ship it in the afternoon. That\'s why, now more than ever, it matters to understand where we stand and where we want to go.',
				'Before writing code I define what "done" means and what stays out, and I look for the unknowns that could slow us down. Then AI implements a good part of it, and I check that what was delivered is what we had agreed on.',
			],
		},
		values: {
			heading: 'What I value',
			items: [
				{ title: 'Team', body: 'The best teams I\'ve been on made me a better engineer. I value teams where we can grow together.' },
				{ title: 'Consistency', body: 'With AI, every feature can be built in a morning, each one a little bit different. Consistency is what separates a good product from a great one.' },
				{ title: 'Iterations', body: 'The first version is never the best one. Creating value is very easy these days, so I put a real first version in front of the customer and improve it with each round.' },
			],
		},
		factsHeading: 'At a glance',
		facts: [
			{ label: 'Focus', value: 'Web applications, design systems, end-to-end products' },
			{ label: 'Tools', value: 'TypeScript, React, Next.js, Node.js, GraphQL, Supabase' },
			{ label: 'Testing', value: 'Jest, Playwright, Sentry' },
			{ label: 'AI workflow', value: 'Claude Code, skills, subagents, MCP and more' },
			{ label: 'Languages', value: 'Spanish (native), English (advanced)' },
		],
		closing: 'I\'m looking for teams that care as much about how things feel as whether they work. If that\'s yours, I\'d like to meet you.',
		actions: {
			email: 'Email me',
			cv: 'View CV',
		},
	},
	uses: {
		meta: {
			title: 'Uses',
			description: 'I use AI every day. It speeds me up; the judgment is still mine.',
		},
		title: 'Uses',
		lead: 'I use AI every day. It speeds me up; the judgment is still mine.',
		table: {
			caption: 'Tools I use',
			cat: 'Category',
			item: 'Item',
			note: 'Note',
		},
		rows: [
			{ cat: 'Editor', item: 'VS Code', note: 'The usual: fast, extensible, no surprises.' },
			{ cat: 'Terminal', item: 'iTerm2 + Oh My Zsh', note: 'Shortcuts and autocomplete, so I never type things twice.' },
			{ cat: 'AI', item: 'Claude Code and Claude Desktop', note: 'Specs first, then tests; the agent writes, I review.' },
			{ cat: 'AI', item: 'Superpowers and mattpocock-skills', note: 'Agent skills to plan, test and review.' },
			{ cat: 'Hardware', item: 'MacBook Pro 2021, M1, 64 GB', note: 'Everything open at once, nothing to close.' },
			{ cat: 'Apps', item: 'Obsidian', note: 'My vault: what I learn and decide gets written down.' },
		],
	},
	now: {
		meta: {
			title: 'Now',
			description: "What I'm up to now: a billing service in Go, muay thai, and conversations about problems technology can lighten.",
		},
		title: 'Now',
		updated: { label: 'Updated', date: 'November 25, 2026', place: 'Rosario' },
		work: {
			heading: 'Work',
			body: 'Freelance. Keen to join a team and help grow a product.',
		},
		building: {
			heading: 'Building',
			items: [
				{
					name: 'Billing service',
					text: "a microservice that sends payment reminders, creates payment links and tracks each client's installments.",
				},
			],
		},
		learning: {
			heading: 'Learning',
			items: [{ name: 'Go', text: "I'm learning it by building the billing service." }],
		},
		offline: {
			heading: 'Outside work',
			items: [
				{ text: 'I train muay thai: it tempers body and mind.' },
				{ text: 'I cook for the love of my life.' },
				{ text: 'I walk my dog.' },
			],
		},
		films: {
			heading: 'Latest films',
			items: [
				{ label: 'Murder on the Orient Express', href: 'https://en.wikipedia.org/wiki/Murder_on_the_Orient_Express_(2017_film)' },
				{ label: 'Death on the Nile', href: 'https://en.wikipedia.org/wiki/Death_on_the_Nile_(2022_film)' },
				{ label: 'A Haunting in Venice', href: 'https://en.wikipedia.org/wiki/A_Haunting_in_Venice' },
			],
		},
		openTo: {
			heading: 'Open to',
			body: 'Talking through problems where technology can lighten the load.',
		},
		closing: { before: 'This is a ', link: '/now page', after: ": what I'm focused on right now." },
	},
	colophon: {
		meta: {
			title: 'Colophon',
			description: 'How this site is built, layer by layer, and why I picked each piece.',
		},
		title: 'Colophon',
		lead: 'How this site is built, layer by layer, and why I picked each piece.',
		table: {
			caption: 'How this site is built',
			layer: 'Layer',
			tech: 'Technology',
			why: 'Why',
		},
		rows: [
			{ layer: 'Framework', tech: 'Astro', why: "It outputs static HTML and ships no JavaScript the page doesn't need." },
			{ layer: 'Types', tech: 'TypeScript', why: 'If a translation is missing, the check fails before anything ships.' },
			{ layer: 'Languages', tech: 'Astro i18n', why: 'One file per page and one route map for ES and EN.' },
			{ layer: 'Styles', tech: 'CSS with tokens', why: 'No framework: every color and every size comes from a token, with two themes and a dark mode.' },
			{ layer: 'Typography', tech: 'Atkinson Hyperlegible Next and Commit Mono', why: 'One for easy reading and one as a technical accent. Both are served from this site.' },
			{ layer: 'Design', tech: 'Claude Design', why: 'The wireframes and the first visual pass. The final calls were mine.' },
			{ layer: 'Build', tech: 'Claude Code', why: 'It writes the code from specs and plans; I decide and review every section.' },
			{ layer: 'Deploy', tech: 'Cloudflare Workers', why: 'Static files served from the edge; a tiny Worker only picks the language on /.' },
			{
				layer: 'Analytics',
				tech: 'PostHog',
				why: 'Counts visits and replays sessions so I can see what works. No cookies and no profiles; it loads after the page and goes through this domain.',
			},
		],
		styleguide: { before: "Want to see each piece? It's in the ", link: 'styleguide', after: '.' },
		source: { before: 'The code is on ', link: 'GitHub', after: '.' },
	},
	changelog: {
		meta: {
			title: 'Changelog',
			description: 'How this portfolio evolved, version by version: what changed, when and why. Only the changes that are worth reading about.',
		},
		title: 'Changelog',
		lead: 'How this site has changed, version by version.',
	},
	styleguide: {
		meta: {
			title: 'Styleguide',
			description: 'The tokens and base styles of juaniw.com.',
		},
		intro:
			"The tokens and base styles of this site: colors, typography, spacing and plain HTML elements. Everything you see here uses the active theme and mode. The mode follows your system's until you pick one in the header's selector.",
		color: {
			heading: 'Color',
			lead: "The accent is only for things you can click or tap. Take it away and the page still makes sense.",
			contrastHeading: 'Contrast (WCAG 2.2 AA)',
			pair: 'Pair',
			minimum: 'Minimum',
			light: 'Light',
			dark: 'Dark',
		},
		colorUse: {
			'--color-bg': 'Page background',
			'--color-surface': 'Surfaces (row hover, later on)',
			'--color-border': 'Lines in the header, footer, fact sheet and tables',
			'--color-text': 'Main text',
			'--color-text-muted': 'Dates, roles, metadata, footer, separators',
			'--color-accent': 'Links, current nav item, CTA. Only things you can click or tap',
			'--color-accent-hover': 'Hover for everything that uses the accent',
			'--color-focus': 'Focus ring (same as the accent)',
			'--color-selection': 'Background of selected text (accent at 30%)',
			'--color-on-selection': 'Selected text',
		},
		typography: {
			heading: 'Typography',
			lead: 'Atkinson Hyperlegible Next for reading; Commit Mono as the technical accent.',
			weightSample: 'I like building things.',
			arrowSample: 'See projects',
			scaleHeading: 'Scale',
			scaleSample: 'I own ambiguous features end to end with minimal hand-holding.',
			leadingHeading: 'Line height and tracking',
		},
		textSizeUse: {
			'--text-2xs': 'Uppercase labels',
			'--text-xs': 'Mono: dates, metadata, fact sheet',
			'--text-sm': 'Footer, fact sheet values',
			'--text-nav': 'Header',
			'--text-base': 'Rows, tables',
			'--text-md': 'Body text',
			'--text-lg': 'h1 on inner pages',
			'--text-xl': 'h1 on the home and About pages',
			'--text-display': 'The 404 mark',
		},
		spacing: {
			heading: 'Spacing',
			lead: 'A 4 px scale. The last tokens are fluid: they grow with the screen width.',
		},
		elements: {
			heading: 'Elements',
			lead: "Plain HTML with the base styles. The h1 is this page's title: there's only one per page. Try selecting text and tabbing through the links.",
			sectionTitle: 'Section title (h2)',
			caseTitle: 'Configs and AI Configs (h3)',
			problemLabel: 'Problem:',
			problemBody:
				"customers couldn't change their AI agents' configuration in real time without a new deploy. Links are",
			linkText: 'always underlined',
			linkAfter: 'and change tone on hover.',
			listItems: ['Lists have no bullets.', 'Each component sets its own spacing.'],
			tableCaption: 'Tools I use',
			tableCategory: 'Category',
			tableItem: 'Item',
		},
		shape: {
			heading: 'Shape and layout',
			focusLabel: 'Focus',
			focusCaption: 'Focus ring, always visible',
		},
		layoutUse: {
			'--measure': 'Width of the reading column (this page)',
			'--header-height': 'Minimum header height on desktop',
			'--tap-min': 'Minimum touch target',
			'--row-date-col': 'Date column of the experience list',
			'--fact-label-col': 'Fact sheet label on mobile',
			'--table-cat-col': 'First column of the tables',
			'--table-item-col': 'Second column of the tables',
			'--border-width': 'Every line',
			'--focus-width': 'Focus ring thickness',
			'--focus-offset': 'Focus ring offset',
			'--underline-offset': 'Underline offset',
			'--dot-size': 'Dot on the current nav item',
		},
	},
};
