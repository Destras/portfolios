// Post-build checks over dist/. Run: npx astro build && npm run test:dist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

import { site } from '../src/data/site.ts';
import { detailTitle, homeTitle } from '../src/lib/page-meta.ts';
import { detailBases, GUESTBOOK_SIGN_SLUG, routes } from '../src/i18n/routeMap.ts';
import { parseChangelog } from '../src/lib/changelog.ts';
import { guestbookMode } from '../src/lib/guestbook/config.ts';
import { samples } from '../src/lib/guestbook/samples.ts';
import { en } from '../src/i18n/en.ts';
import { es } from '../src/i18n/es.ts';

const dist = new URL('../dist/', import.meta.url).pathname;
const root = new URL('../', import.meta.url).pathname;
const dicts = { en, es };
const locales = ['es', 'en'];

// All expectations come from the owner's data (src/data/*.json, src/data/site.ts, the dictionaries), never from literals,
// so the suite passes for any owner's data.
const readJson = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const rows = { experiences: readJson('src/data/experiences.json'), projects: readJson('src/data/projects.json') };
const rowSlug = (row, locale) => row.slug?.[locale] ?? row.id;
// A detail page exists only for rows that have a Markdown body in src/content.
const hasBody = (kind, row) => existsSync(join(root, 'src/content', kind, 'en', `${row.id}.md`));
const detailRows = Object.entries(rows).flatMap(([kind, list]) => list.filter((r) => hasBody(kind, r)).map((row) => ({ kind, row })));
const detailFile = (kind, row, locale) => `${locale}/${detailBases[kind][locale]}/${rowSlug(row, locale)}/index.html`;
const detailUrl = (kind, row, locale) => `${site.url}/${locale}/${detailBases[kind][locale]}/${rowSlug(row, locale)}/`;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Work refs ({ kind, id }) of a data file, in order, parsed from its source (it imports .astro types, so it is not imported here).
const workRefs = (path) =>
	[...readFileSync(join(root, path), 'utf8').matchAll(/\{\s*kind:\s*'(projects|experiences)',\s*id:\s*'([^']+)'/g)].map(([, kind, id]) => ({
		kind,
		row: rows[kind].find((r) => r.id === id),
	}));
const featured = workRefs('src/data/home.ts');
const navOf = (html) => html.match(/<nav class="site-nav[\s\S]*?<\/nav>/)[0];
const anchors = (html) => [...html.matchAll(/<a\s[^>]*>/g)].map((m) => m[0]);
const tagged = (html, event) => anchors(html).filter((a) => a.includes(`data-track="${event}"`));
const aboutFile = (locale) => `${locale}/${routes.about[locale]}/index.html`;

/** A file of the build, by its path relative to dist/. Throws if it doesn't exist. */
export function readDist(path) {
	return readFileSync(join(dist, path), 'utf8');
}

/** Every HTML file of the build, relative to dist/. */
export function distHtmlFiles() {
	return readdirSync(dist, { recursive: true })
		.filter((f) => f.endsWith('.html'))
		.map((f) => relative(dist, join(dist, f)));
}

test('robots.txt allows everything and points to the sitemap', () => {
	const robots = readDist('robots.txt');
	assert.match(robots, /^User-agent: \*$/m);
	assert.match(robots, /^Allow: \/$/m);
	assert.match(robots, new RegExp(`^Sitemap: ${escapeRe(site.url)}/sitemap-index\\.xml$`, 'm'));
});

test('sitemap lists only canonical indexable URLs', () => {
	const urls = [...readDist('sitemap-0.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
	assert.ok(!urls.includes(`${site.url}/`), 'root redirect listed');
	assert.ok(!urls.some((u) => u.includes('/styleguide/') || u.includes('404')), 'styleguide or 404 listed');
	assert.ok(urls.includes(`${site.url}/en/`) && urls.includes(`${site.url}/es/`));
	for (const u of urls) assert.ok(u.startsWith(`${site.url}/`), `${u}: not on site.url`);
	for (const { kind, row } of detailRows) for (const l of locales) assert.ok(urls.includes(detailUrl(kind, row, l)), `${detailUrl(kind, row, l)} missing`);
});

test('styleguide pages are noindex', () => {
	for (const p of ['es/styleguide/index.html', 'en/styleguide/index.html'])
		assert.match(readDist(p), /<meta name="robots" content="noindex"/, p);
});

test('every page links the sitemap', () => {
	// dist/index.html is the noindex meta-refresh fallback of the `/` redirect (src/pages/index.astro), not a page.
	for (const f of distHtmlFiles().filter((f) => f !== 'index.html')) assert.match(readDist(f), /<link rel="sitemap" href="\/sitemap-index\.xml"/, f);
});

const jsonLd = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);

test('About has a ProfilePage JSON-LD and og:type profile', () => {
	for (const l of ['es', 'en']) {
		const html = readDist(aboutFile(l));
		const ld = jsonLd(html);
		assert.equal(ld['@type'], 'ProfilePage');
		assert.equal(ld.url, `${site.url}/${l}/${routes.about[l]}/`);
		assert.equal(ld.mainEntity.jobTitle, site.jobTitle);
		assert.deepEqual(ld.mainEntity.sameAs, site.socialProfiles.map((p) => p.href));
		assert.match(html, /<meta property="og:type" content="profile"/);
	}
});

test('detail pages have a 3-level BreadcrumbList and og:type article', { skip: detailRows.length === 0 && 'no detail pages' }, () => {
	// First row of whichever kind exists (experiences first, then projects).
	const { kind, row } = detailRows[0];
	const html = readDist(detailFile(kind, row, 'en'));
	const ld = jsonLd(html);
	assert.equal(ld['@type'], 'BreadcrumbList');
	assert.equal(ld.itemListElement.length, 3);
	assert.equal(ld.itemListElement[2].item, detailUrl(kind, row, 'en'));
	assert.match(html, /<meta property="og:type" content="article"/);
});

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

test('detail titles carry the role and descriptions are 120–160 chars', () => {
	const first = rows.experiences[0];
	if (first && hasBody('experiences', first)) {
		const expected = decode(detailTitle({ name: first.org, role: first.role.en }));
		const title = decode(readDist(detailFile('experiences', first, 'en')).match(/<title>([^<]+)<\/title>/)[1]);
		assert.equal(title, expected);
	}
	const details = distHtmlFiles().filter((f) => /\/(experiencia|experience|proyectos|projects)\/.+\//.test(f));
	assert.equal(details.length, 2 * detailRows.length, `found ${details.length} detail pages`);
	for (const f of details) {
		const d = decode(readDist(f).match(/<meta name="description" content="([^"]+)"/)[1]);
		assert.ok(d.length >= 120 && d.length <= 160, `${f}: ${d.length}`);
	}
});

test('projects page h2 is not a copy of the h1', { skip: rows.projects.length === 0 && 'no projects' }, () => {
	assert.match(readDist('en/projects/index.html'), new RegExp(`>${escapeRe(en.projects.projectsHeading)}<`));
	assert.match(readDist('es/proyectos/index.html'), new RegExp(`>${escapeRe(es.projects.projectsHeading)}<`));
});

test('detail pages with a translated slug cross-link both ways', () => {
	for (const { kind, row } of detailRows.filter(({ row }) => row.slug && row.slug.es !== row.slug.en)) {
		for (const [l, other] of [['en', 'es'], ['es', 'en']]) {
			const html = readDist(detailFile(kind, row, l));
			assert.match(html, new RegExp(`<link rel="canonical" href="${escapeRe(detailUrl(kind, row, l))}"`), `${row.id} canonical ${l}`);
			assert.match(html, new RegExp(`hreflang="${other}" href="${escapeRe(detailUrl(kind, row, other))}"`), `${row.id} hreflang ${l}->${other}`);
			// The other language's slug must not exist under this language's base.
			assert.throws(() => readDist(`${l}/${detailBases[kind][l]}/${rowSlug(row, other)}/index.html`), `${row.id}: ${other} slug leaked into ${l}`);
		}
	}
});

test('_redirects, if present, holds only permanent or temporary redirects', () => {
	if (!existsSync(join(dist, '_redirects'))) return;
	const lines = readDist('_redirects').split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'));
	for (const l of lines) assert.match(l, /^\S+ \S+ 30[1278]$/, l);
});

test('home uses one positioning label and shows availability', () => {
	for (const l of locales) {
		const t = dicts[l];
		const html = readDist(`${l}/index.html`);
		assert.ok(decode(html).includes(`<title>${homeTitle(t.home.meta.title)}</title>`), `${l}: title`);
		assert.ok(decode(html).includes(t.home.title), `${l}: h1 text`);
		assert.match(html, /<h1[ >]/, l);
		assert.ok(decode(html).includes(t.home.availability), `${l}: availability`);
		const leads = [...html.matchAll(/<p class="profile-intro__lead"[^>]*>([\s\S]*?)<\/p>/g)].map((m) => decode(m[1]).trim());
		assert.deepEqual(leads, [...t.home.lead], `${l}: lead paragraphs`);
	}
});

test('home links every featured entry with a detail page, in featuredRefs order', { skip: featured.length === 0 && 'no featured entries' }, () => {
	for (const { row } of featured) assert.ok(row, 'a featuredRefs id has no row in src/data/*.json');
	for (const l of locales) {
		const html = readDist(`${l}/index.html`);
		let from = 0;
		for (const { kind, row } of featured.filter(({ kind, row }) => hasBody(kind, row))) {
			const href = `href="/${l}/${detailBases[kind][l]}/${rowSlug(row, l)}/"`;
			const at = html.indexOf(href, from);
			assert.ok(at >= 0, `${l}: ${href} missing, or out of featuredRefs order`);
			from = at + href.length;
		}
	}
});

test('About is the first nav item on every page, and both locales point to each other', () => {
	for (const f of distHtmlFiles().filter((f) => /^(es|en)\//.test(f))) {
		const l = f.slice(0, 2);
		assert.equal(navOf(readDist(f)).match(/href="([^"]+)"/)[1], `/${l}/${routes.about[l]}/`, f);
	}
	for (const [l, other] of [['es', 'en'], ['en', 'es']]) {
		assert.ok(readDist(aboutFile(l)).includes(`hreflang="${other}" href="${site.url}/${other}/${routes.about[other]}/"`), l);
		assert.ok(readDist('sitemap-0.xml').includes(`${site.url}/${l}/${routes.about[l]}/<`), `${l} sitemap`);
	}
});

test('About shows the intro, how I work, what I value and the facts, and leaves the work to the home and Projects', () => {
	assert.equal(es.about.howIWork.body.length, en.about.howIWork.body.length, 'howIWork.body: same paragraph count in ES and EN');
	for (const l of locales) {
		const t = dicts[l].about;
		const main = decode(readDist(aboutFile(l)).match(/<main[\s\S]*<\/main>/)[0]);
		for (const text of [site.name, t.eyebrow, t.title, ...t.lead, t.howIWork.heading, ...t.howIWork.body, t.values.heading, ...t.values.items.flatMap((x) => [x.title, x.body]), t.factsHeading, t.closing, ...t.facts.flatMap((x) => [x.label, x.value])]) assert.ok(main.includes(text), `${l}: ${text}`);
		assert.equal(tagged(main, 'project_click').length, 0, `${l}: work rows`);
		assert.ok(!main.includes('profile-intro__availability'), `${l}: availability is on the home only`);
		assert.equal(main.match(/<h2/g).length, 3, `${l}: "how I work", "what I value" and facts headings`);
		assert.ok(main.indexOf('id="about-how"') < main.indexOf('id="about-values"') && main.indexOf('id="about-values"') < main.indexOf('id="about-facts"'), `${l}: "what I value" sits between "how I work" and the facts`);
		assert.ok(main.indexOf('</dl>') < main.indexOf(t.closing) && main.indexOf(t.closing) < main.indexOf('about-actions'), `${l}: the closing line sits between the facts and the buttons`);
		assert.ok(main.indexOf('</dl>') < main.indexOf('about-actions'), `${l}: actions close the page`);
	}
});

test('every /now block that renders has content', () => {
	// A list block with no items, or a paragraph block with an empty body, is not rendered at all.
	for (const l of locales) {
		const html = readDist(`${l}/now/index.html`);
		const blocks = [...html.matchAll(/<section\b[^>]*class="now-block"[^>]*>([\s\S]*?)<\/section>/g)];
		// Every block with content renders (zero is valid when the owner left all of them empty).
		const n = dicts[l].now;
		const expected =
			[n.work.body, n.openTo.body].filter((b) => b.trim() !== '').length +
			[n.building, n.learning, n.offline, n.films].filter((b) => b.items.length > 0).length;
		assert.equal(blocks.length, expected, `${l}: rendered now blocks`);
		for (const [open, body] of blocks) {
			const id = open.match(/aria-labelledby="([^"]+)"/)?.[1];
			const hasItem = /<li[ >]/.test(body);
			const hasText = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].some(([, p]) => p.replace(/<[^>]*>/g, '').trim() !== '');
			assert.ok(hasItem || hasText, `${l}: ${id} renders empty`);
		}
	}
});

test('CV, when the owner has one, is built and linked from home', { skip: !site.cvHref && 'no CV' }, () => {
	readDist(site.cvHref.replace(/^\//, ''));
	for (const l of locales) assert.ok(readDist(`${l}/index.html`).includes(`href="${site.cvHref}"`), l);
});

// Comments are stripped so one never counts as config. `//` only counts at a line start or after whitespace, which spares URLs.
const astroConfig = readFileSync(join(root, 'astro.config.mjs'), 'utf8')
	.replace(/\/\*[\s\S]*?\*\//g, '')
	.replace(/(^|\s)\/\/.*$/gm, '$1');
const insightsHosts = ['https://cloudflareinsights.com', 'https://static.cloudflareinsights.com'];

const sha256 = (s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;

test('inline scripts and styles are allowed by the page CSP', () => {
	// dist/index.html is the meta-refresh fallback of `/` (no scripts, no styles), emitted by Astro.redirect without a CSP.
	for (const f of distHtmlFiles().filter((f) => f !== 'index.html')) {
		const html = readDist(f);
		const csp = html.match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)?.[1];
		assert.ok(csp, `${f}: no CSP meta`);
		for (const [, attrs, body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))
			if (!/\bsrc=/.test(attrs) && !/application\/ld\+json/.test(attrs)) assert.ok(csp.includes(sha256(body)), `${f}: script not hashed`);
		for (const [, body] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) assert.ok(csp.includes(sha256(body)), `${f}: style not hashed`);
		// The Cloudflare Insights hosts are in the page CSP exactly when astro.config.mjs lists them (a fork may drop analytics).
		for (const host of insightsHosts) assert.equal(csp.includes(host), astroConfig.includes(host), `${f}: ${host}`);
		assert.match(csp, /object-src 'none'/);
	}
});

test('_headers sets the security headers on every path', () => {
	const h = readDist('_headers');
	for (const line of [
		'Strict-Transport-Security: max-age=31536000',
		'X-Content-Type-Options: nosniff',
		'Referrer-Policy: strict-origin-when-cross-origin',
		'X-Frame-Options: DENY',
		'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
	])
		assert.ok(h.includes(line), line);
	assert.match(h, /^\/\*$/m);
});

test('colophon names the real host', () => {
	for (const p of ['en/colophon/index.html', 'es/colofon/index.html']) {
		const html = readDist(p);
		assert.ok(!html.includes('Netlify'), p);
		assert.ok(html.includes('Cloudflare Workers'), p);
	}
});

test('manifest carries the name, the icons, and theme_color from site', () => {
	const m = JSON.parse(readDist('manifest.webmanifest'));
	assert.equal(m.name, site.name);
	assert.deepEqual(m.icons.map((i) => i.src), ['/icon-192.png', '/icon-512.png']);
	for (const { src } of m.icons) readDist(src.replace(/^\//, ''));
	assert.equal(m.theme_color, site.themeColor);
});

test('CSP allows the replay worker and no PostHog host', () => {
	for (const f of distHtmlFiles().filter((f) => f !== 'index.html')) {
		const csp = readDist(f).match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)?.[1] ?? '';
		assert.match(csp, /worker-src 'self' blob:/, f);
		assert.ok(!csp.includes('posthog.com'), `${f}: events must go through the first-party proxy`);
	}
});


test('About tags the email and CV buttons', () => {
	for (const locale of locales) {
		const html = readDist(aboutFile(locale));
		const email = tagged(html, 'email_click');
		assert.equal(email.length, 1, locale);
		assert.ok(email[0].includes(`href="mailto:${site.email}"`) && email[0].includes('data-location="hero"'));
		if (site.cvHref) assert.ok(tagged(html, 'cv_click').some((a) => a.includes('data-location="hero"') && a.includes('data-format="pdf"')), `${locale}: CV`);
	}
});

test('every page tags the footer links', () => {
	for (const f of distHtmlFiles().filter((f) => f !== 'index.html')) {
		const html = readDist(f);
		if (site.cvHref) assert.ok(tagged(html, 'cv_click').some((a) => a.includes('data-location="footer"') && a.includes('data-format="pdf"')), `${f}: footer CV`);
		for (const p of site.socialProfiles) {
			const host = new URL(p.href).hostname.replace(/^www\./, '');
			const event = host === 'linkedin.com' ? 'linkedin_click' : host === 'github.com' ? 'github_click' : null;
			if (event) assert.ok(tagged(html, event).some((a) => a.includes(`href="${p.href}"`) && a.includes('data-location="footer"')), `${f}: ${event}`);
		}
	}
});

test('every page shows the carbon result in the footer, only when the owner has one', () => {
	for (const f of distHtmlFiles().filter((f) => f !== 'index.html')) {
		const footer = readDist(f).match(/<footer[\s\S]*<\/footer>/)[0];
		assert.equal(footer.includes('carbon-link'), Boolean(site.carbon), f);
		if (!site.carbon) continue;
		const grams = new Intl.NumberFormat(f.startsWith('es/') ? 'es' : 'en').format(site.carbon.gramsPerVisit);
		for (const text of [`href="${site.carbon.href}"`, `>${site.carbon.rating}<`, grams]) assert.ok(footer.includes(text), `${f}: ${text}`);
	}
});

test('featured rows with a detail page are tagged project_click', { skip: featured.length === 0 && 'no featured entries' }, () => {
	const html = readDist('en/index.html');
	for (const { kind, row } of featured.filter(({ kind, row }) => hasBody(kind, row))) {
		assert.ok(
			tagged(html, 'project_click').some((a) => a.includes(`data-project="${row.id}"`) && a.includes(`data-kind="${kind}"`) && a.includes('data-target="detail"')),
			`${kind}/${row.id}`,
		);
	}
});

test('/notrack/ is noindex and out of the sitemap', () => {
	const html = readDist('notrack/index.html');
	assert.match(html, /<meta name="robots" content="noindex"/);
	assert.match(html, /data-notrack-toggle/);
	assert.ok(!readDist('sitemap-0.xml').includes('/notrack/'));
});

test('the analytics script is on every page but /notrack/, and posthog-js stays behind a dynamic import', () => {
	const entry = /<script type="module" src="(\/_astro\/Analytics\.[^"]+\.js)">/;
	let entryPath;
	for (const f of distHtmlFiles().filter((f) => f !== 'index.html')) {
		const html = readDist(f);
		const src = html.match(entry)?.[1];
		if (f === 'notrack/index.html') assert.equal(src, undefined, 'the opt-out page must not track');
		else assert.ok(src, `${f}: no analytics script`);
		entryPath ??= src;
	}
	// The SDK is the only big chunk: the entry may reach it with import(), never with a static import.
	const code = readDist(entryPath.slice(1));
	const staticImports = [...code.matchAll(/(?:^|[;\n])\s*import\s*(?:[\w${},*\s]+from\s*)?["']([^"']+)["']/g)].map((m) => m[1]);
	for (const spec of staticImports) {
		const size = readDist(join('_astro', spec.replace(/^\.\//, ''))).length;
		assert.ok(size < 50_000, `${spec} (${size} bytes) is statically imported by the analytics entry`);
	}
	assert.match(code, /import\(/, 'no dynamic import in the analytics entry');
});

// Writing: frontmatter is the source, so these tests hold with drafts only and with published pieces.
const writingDir = (folder, l) => join(root, 'src/content', folder, l);
const field = (src, key) => src.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1].trim();
const readPieces = (folder) => (existsSync(writingDir(folder, 'es')) ? readdirSync(writingDir(folder, 'es')) : [])
	.filter((f) => f.endsWith('.md'))
	.map((f) => {
		const src = Object.fromEntries(locales.map((l) => [l, readFileSync(join(writingDir(folder, l), f), 'utf8').split(/^---$/m)[1]]));
		return {
			name: f.replace(/\.md$/, ''),
			draft: field(src.es, 'draft') === 'true',
			slugs: Object.fromEntries(locales.map((l) => [l, field(src[l], 'urlSlug') ?? f.replace(/\.md$/, '')])),
		};
	});
const caseStudies = readPieces('case-studies');
const notes = readPieces('notes');
const allPieces = [...caseStudies, ...notes];
const isPublished = (c) => !c.draft;
const publishedStudies = caseStudies.filter(isPublished);
const publishedPieces = allPieces.filter(isPublished);
// Names in featuredWriting, in order, parsed from src/data/home.ts like the work refs.
const featuredWriting = [...(readFileSync(join(root, 'src/data/home.ts'), 'utf8').match(/featuredWriting[^=]*=\s*\[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
const writingBase = { es: '/es/escritos/', en: '/en/writing/' };

test('home is the intro, featured writing and featured work, with no contact buttons', () => {
	for (const l of locales) {
		const html = readDist(`${l}/index.html`);
		const main = decode(html.match(/<main[\s\S]*<\/main>/)[0]);
		assert.ok(!main.includes('profile-intro__eyebrow') && !main.includes('fact-list') && !main.includes('button-link'), l);
		assert.equal(tagged(main, 'project_click').length, featured.filter(({ kind, row }) => hasBody(kind, row)).length, l);
		assert.equal(main.includes(dicts[l].home.writing.heading), featuredWriting.length > 0, `${l}: writing heading`);
		const hrefs = featuredWriting.map((name) => `${writingBase[l]}${publishedStudies.find((c) => c.name === name).slugs[l]}/`);
		assert.deepEqual([...main.matchAll(/<a class="writing-row__link"[^>]*href="([^"]+)"/g)].map((m) => m[1]), hrefs, l);
		if (hrefs.length > 0) assert.ok(main.indexOf(dicts[l].home.writing.heading) < main.indexOf(dicts[l].home.work.heading), `${l}: writing goes first`);
		assert.equal(jsonLd(html)['@type'], 'WebSite');
		assert.match(html, /<meta property="og:type" content="website"/);
	}
});

test('drafts are never built', () => {
	for (const { slugs } of allPieces.filter((c) => c.draft))
		for (const l of locales) assert.ok(!existsSync(join(dist, writingBase[l], slugs[l], 'index.html')), slugs[l]);
});

test('Writing exists and is linked only when something is published', () => {
	const live = publishedPieces.length > 0;
	const sitemap = readDist('sitemap-0.xml');
	for (const l of locales) {
		assert.equal(existsSync(join(dist, writingBase[l], 'index.html')), live, l);
		assert.equal(navOf(readDist(`${l}/index.html`)).includes(`href="${writingBase[l]}"`), live, `${l} nav`);
		assert.equal(sitemap.includes(`${site.url}${writingBase[l]}<`), live, `${l} sitemap`);
	}
	assert.equal(readDist('404.html').includes('href="/en/writing/"'), live, '404');
});

test('Now is in the footer, not in the header nav or the 404 rows', () => {
	for (const l of locales) {
		const html = readDist(`${l}/index.html`);
		assert.ok(!navOf(html).includes(`href="/${l}/now/"`), `${l} nav`);
		assert.ok(html.match(/<footer[\s\S]*<\/footer>/)[0].includes(`href="/${l}/now/"`), `${l} footer`);
	}
	assert.ok(!readDist('404.html').match(/<main[\s\S]*<\/main>/)[0].includes('href="/en/now/"'));
});

test('the Writing page has one section per kind with something published', { skip: publishedPieces.length === 0 && 'nothing published' }, () => {
	for (const l of locales) {
		const html = readDist(`${writingBase[l].slice(1)}index.html`);
		assert.equal(html.includes('id="case-studies-title"'), publishedStudies.length > 0, `${l} case studies`);
		assert.equal(html.includes('id="notes-title"'), notes.some(isPublished), `${l} notes`);
	}
});

test('published pieces are listed, cross-linked and described', { skip: publishedPieces.length === 0 && 'nothing published' }, () => {
	for (const { slugs } of publishedPieces) {
		for (const [l, other] of [['es', 'en'], ['en', 'es']]) {
			const path = `${writingBase[l]}${slugs[l]}/`;
			const html = readDist(`${path.slice(1)}index.html`);
			assert.ok(readDist(`${writingBase[l].slice(1)}index.html`).includes(`href="${path}"`), `${path} not listed`);
			assert.match(html, new RegExp(`<link rel="canonical" href="${escapeRe(site.url + path)}"`));
			assert.ok(html.includes(`hreflang="${other}" href="${site.url}${writingBase[other]}${slugs[other]}/"`), `${path} hreflang`);
			assert.match(html, /<meta property="og:type" content="article"/);
			const crumbs = jsonLd(html).itemListElement;
			assert.equal(crumbs[1].item, `${site.url}${writingBase[l]}`);
			assert.equal(crumbs[2].item, `${site.url}${path}`);
			const d = decode(html.match(/<meta name="description" content="([^"]+)"/)[1]);
			assert.ok(d.length >= 120 && d.length <= 160, `${path}: description is ${d.length} chars; set metaDescription`);
		}
	}
});

test('code blocks in Markdown bodies scroll inside the column instead of widening the page', { skip: detailRows.length === 0 && 'no detail pages' }, () => {
	const css = [
		...readdirSync(join(dist, '_astro')).filter((f) => f.endsWith('.css')).map((f) => readDist(join('_astro', f))),
		...[...readDist(detailFile(detailRows[0].kind, detailRows[0].row, 'en')).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]),
	].join('\n');
	assert.match(css, /\.prose[^{},]* pre\{[^}]*overflow-x:auto/);
});

const changelog = parseChangelog(readJson('src/data/changelog.json'));
const changelogPath = (l) => `/${l}/${routes.changelog[l]}/`;

test('Changelog exists and is linked from the footer only when it has entries', () => {
	const live = changelog.length > 0;
	for (const l of locales) {
		const home = readDist(`${l}/index.html`);
		assert.equal(existsSync(join(dist, changelogPath(l), 'index.html')), live, l);
		assert.equal(home.match(/<footer[\s\S]*<\/footer>/)[0].includes(`href="${changelogPath(l)}"`), live, `${l} footer`);
		assert.ok(!navOf(home).includes(changelogPath(l)), `${l} nav`);
		assert.equal(readDist('sitemap-0.xml').includes(`${site.url}${changelogPath(l)}<`), live, `${l} sitemap`);
	}
});

test('every version renders newest first, with its date and an empty slot for the relative time', { skip: changelog.length === 0 && 'no entries' }, () => {
	for (const l of locales) {
		const main = decode(readDist(`${changelogPath(l).slice(1)}index.html`).match(/<main[\s\S]*<\/main>/)[0]);
		const items = [...main.matchAll(/<li\b[\s\S]*?<\/li>/g)].map((m) => m[0]);
		assert.equal(items.length, changelog.length, l);
		changelog.forEach((entry, i) => {
			for (const text of [entry.version, `datetime="${entry.publishedAt}"`, entry.title[l], entry.description[l]])
				assert.ok(items[i].includes(text), `${l} ${entry.version}: ${text}`);
			assert.match(items[i], /<span[^>]*\bdata-ago\b[^>]*\bhidden\b[^>]*><\/span>/, `${l} ${entry.version}`);
		});
	}
});

test('internal links of the changelog point to built pages', { skip: changelog.length === 0 && 'no entries' }, () => {
	for (const l of locales) {
		const main = readDist(`${changelogPath(l).slice(1)}index.html`).match(/<main[\s\S]*<\/main>/)[0];
		for (const [, href] of main.matchAll(/href="(\/[^"]*)"/g)) assert.ok(existsSync(join(dist, href, 'index.html')), href);
	}
});

// The same decision as the build: `test:dist` loads .env, like Astro does.
const guestbookOn = guestbookMode(process.env, { dev: false, sample: false }).mode === 'on';
const guestbookPath = (l) => `/${l}/${routes.guestbook[l]}/`;
const guestbookSignPath = (l) => `${guestbookPath(l)}${GUESTBOOK_SIGN_SLUG}/`;

test('the guestbook is built, linked after Uses and in the sitemap only when it is on', () => {
	for (const [l, other] of [['es', 'en'], ['en', 'es']]) {
		const home = readDist(`${l}/index.html`);
		const links = [...home.match(/<footer[\s\S]*<\/footer>/)[0].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
		const afterUses = links[links.indexOf(`/${l}/${routes.uses[l]}/`) + 1];
		assert.equal(existsSync(join(dist, guestbookPath(l), 'index.html')), guestbookOn, l);
		assert.equal(links.includes(guestbookPath(l)), guestbookOn, `${l} footer`);
		assert.equal(afterUses === guestbookPath(l), guestbookOn, `${l} footer order`);
		assert.ok(!navOf(home).includes(guestbookPath(l)), `${l} nav`);
		assert.equal(readDist('sitemap-0.xml').includes(`${site.url}${guestbookPath(l)}<`), guestbookOn, `${l} sitemap`);
		assert.equal(existsSync(join(dist, guestbookSignPath(l), 'index.html')), guestbookOn, `${l} sign page`);
		assert.ok(!readDist('sitemap-0.xml').includes(`${site.url}${guestbookSignPath(l)}<`), `${l} sign page in sitemap`);
		if (guestbookOn) assert.ok(readDist(`${guestbookPath(l).slice(1)}index.html`).includes(`hreflang="${other}" href="${site.url}${guestbookPath(other)}"`), `${l} hreflang`);
	}
	const allowTurnstile = distHtmlFiles().filter((f) => readDist(f).includes('challenges.cloudflare.com'));
	assert.deepEqual(allowTurnstile.sort(), guestbookOn ? ['en', 'es'].map((l) => `${guestbookSignPath(l).slice(1)}index.html`) : []);
});

test('no sample signature is ever in dist/', () => {
	for (const f of distHtmlFiles()) {
		const html = readDist(f);
		for (const { name } of samples) assert.ok(!html.includes(name), `${f}: ${name}`);
	}
});
