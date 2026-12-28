import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { fetchApproved } from './lib/guestbook/d1.ts';
import { guestbookLoader } from './lib/guestbook/loader.ts';
import { guestbook as guestbookMode } from './lib/guestbook/mode.ts';

/**
 * Work rows of the projects page (design/pages/projects.md, D-P8).
 * Each entry carries both languages, so a missing translation fails the build,
 * the same guarantee the i18n dictionaries give.
 */
const localized = z.object({ es: z.string().min(1), en: z.string().min(1) });

/** ISO month for `<time datetime>`, e.g. "2024-06". */
const month = z.string().regex(/^\d{4}-\d{2}$/);

const workRow = {
	role: localized,
	/** Display months, e.g. "abr 2026" / "Apr 2026". */
	start: localized,
	/** Display end month, or "actualidad" / "Present". */
	end: localized,
	startIso: month,
	/** null when the work is ongoing: the end is text, not a date. */
	endIso: month.nullable(),
	summary: localized,
	/** Meta description of the detail page (~120–155 chars). Falls back to `summary`. */
	metaDescription: localized.optional(),
	/** URL slug of the detail page per locale, when it differs from the id (src/i18n/routes.ts detailSlugs). */
	slug: localized.optional(),
	/** Detail fact sheet (D-W5): technologies, not translated. */
	stack: z.array(z.string().min(1)).min(1).optional(),
};

const projects = defineCollection({
	loader: file('src/data/projects.json'),
	schema: z.object({
		name: localized,
		...workRow,
		/** Detail fact sheet, projects only (D-W13). */
		status: localized.optional(),
		stakeholders: localized.optional(),
	}),
});

const experiences = defineCollection({
	loader: file('src/data/experiences.json'),
	schema: z.object({ org: z.string().min(1), ...workRow }),
});

/**
 * Long-form bodies of the detail pages (ADR 0001): one Markdown file per locale at
 * src/content/{projects,experiences}/{es,en}/{slug}.md, where {slug} is the JSON row id.
 * Entry ids look like "es/harness". Bodies carry no frontmatter: the facts live in the JSON row.
 * Locale completeness is checked by getWorkDetails() in src/lib/work-details.ts, not here.
 */
const detailBody = z.object({}).strict();

const projectDetails = defineCollection({
	loader: glob({ base: './src/content/projects', pattern: '**/*.md' }),
	schema: detailBody,
});

const experienceDetails = defineCollection({
	loader: glob({ base: './src/content/experiences', pattern: '**/*.md' }),
	schema: detailBody,
});

/**
 * Case studies of the Writing section (ADR 0003): one Markdown file per locale at
 * src/content/case-studies/{es,en}/{name}.md, with all the metadata in its frontmatter.
 * Read them through getCaseStudies() in src/lib/writing-entries.ts, which pairs the locales and drops drafts.
 */
const caseStudies = defineCollection({
	loader: glob({ base: './src/content/case-studies', pattern: '**/*.md' }),
	schema: z
		.object({
			title: z.string().min(1),
			/** One-line text of the row in the Writing list. */
			listSummary: z.string().min(1),
			/** TL;DR at the top of the piece's page, and the meta description when `metaDescription` is absent. */
			summary: z.string().min(1),
			/** ~120–160 chars. */
			metaDescription: z.string().min(1).optional(),
			/** Unquoted YYYY-MM-DD. Not z.coerce: it would turn an empty value into 1970. */
			publishedAt: z.date(),
			/** URL slug in this locale; the file name when absent. Not `slug`: Astro uses that one to replace the entry id. */
			urlSlug: z
				.string()
				.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
				.optional(),
			/** Shows the "translated by AI, not reviewed yet" notice in this locale. Remove it once the owner has reviewed the text. */
			aiTranslated: z.boolean().default(false),
			/** Visible in `astro dev` only. Must match in both locales. */
			draft: z.boolean().default(false),
		})
		.strict(),
});

/**
 * Notes of the Writing section (ADR 0003): short pieces, one Markdown file per locale at src/content/notes/{es,en}/{name}.md.
 * The fields mean the same as in a case study; a note has no TL;DR. Read them through getNotes() in src/lib/writing-entries.ts.
 */
const notes = defineCollection({
	loader: glob({ base: './src/content/notes', pattern: '**/*.md' }),
	schema: z
		.object({
			title: z.string().min(1),
			/** One-line text of the row in the Writing list, and the meta description when `metaDescription` is absent. */
			listSummary: z.string().min(1),
			/** ~120–160 chars. */
			metaDescription: z.string().min(1).optional(),
			publishedAt: z.date(),
			urlSlug: z
				.string()
				.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
				.optional(),
			draft: z.boolean().default(false),
		})
		.strict(),
});

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Approved signatures of the guestbook (ADR 0004), read at build time. Empty when the guestbook is off. */
const guestbook = defineCollection({
	loader: guestbookLoader(guestbookMode, (config) => fetchApproved(config, { fetch, wait })),
	schema: z.object({
		id: z.number().int(),
		name: z.string().min(1),
		country: z.string().length(2).nullable(),
		note: z.string().min(1),
		website: z.url({ protocol: /^https?$/ }).nullable(),
		createdAt: z.iso.datetime(),
	}),
});

export const collections = { projects, experiences, projectDetails, experienceDetails, caseStudies, notes, guestbook };
