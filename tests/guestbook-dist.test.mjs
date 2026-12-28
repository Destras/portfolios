// Checks of the guestbook pages with sample data, over dist-sample/. Run: npm run test:guestbook-dist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { site } from '../src/data/site.ts';
import { en } from '../src/i18n/en.ts';
import { es } from '../src/i18n/es.ts';
import { samples } from '../src/lib/guestbook/samples.ts';
import { countryName } from '../src/lib/guestbook/countries.ts';
import { formatMonth } from '../src/lib/writing.ts';

const dist = new URL('../dist-sample/', import.meta.url).pathname;
const files = { es: 'es/guestbook/index.html', en: 'en/guestbook/index.html' };
const signFiles = { es: 'es/guestbook/sign/index.html', en: 'en/guestbook/sign/index.html' };
const dicts = { es, en };
const locales = ['es', 'en'];
const CONTROLS = ['gb-name', 'gb-note', 'gb-country', 'gb-website'];

const read = (file) => readFileSync(join(dist, file), 'utf8');
const mainOf = (l) => read(files[l]).match(/<main[\s\S]*<\/main>/)[0];
const signMainOf = (l) => read(signFiles[l]).match(/<main[\s\S]*<\/main>/)[0];
const formOf = (l) => signMainOf(l).match(/<guestbook-form[\s\S]*<\/guestbook-form>/)[0];
const rowsOf = (l) => [...mainOf(l).matchAll(/<li\b[^>]*data-country="([^"]*)"[^>]*>[\s\S]*?<\/li>/g)].map(([html, country]) => ({ html, country }));
/** Opening tags of an element, e.g. every `<a …>`. */
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

// Written by hand, newest first: ids 3 and 4 share a date, so the highest goes first.
const expected = [6, 5, 4, 3, 2, 1].map((id) => samples.find((s) => s.id === id));

test('both pages list the same signatures, newest first', () => {
	assert.equal(expected.length, samples.length);
	for (const l of locales) {
		const rows = rowsOf(l);
		assert.deepEqual(rows.map((r) => r.country), expected.map((s) => s.country?.toLowerCase() ?? 'none'), l);
		expected.forEach((s, i) => {
			assert.ok(rows[i].html.includes(s.name), `${l}: ${s.name}`);
			if (s.country) assert.ok(rows[i].html.includes(countryName(s.country, l)), `${l}: country of ${s.name}`);
		});
	}
});

test('months are translated and the exact day is absent', () => {
	for (const l of locales) {
		rowsOf(l).forEach(({ html }, i) => {
			const { created_at } = expected[i];
			const [, datetime, text] = html.match(/<time\b[^>]*\sdatetime="([^"]*)"[^>]*>([^<]*)<\/time>/);
			assert.equal(datetime, created_at.slice(0, 7), l);
			assert.equal(text.trim(), formatMonth(new Date(created_at), l), l);
		});
		for (const { created_at } of samples) assert.ok(!read(files[l]).includes(created_at.slice(0, 10)), `${l}: ${created_at}`);
	}
	assert.ok(rowsOf('es')[0].html.includes('dic 2026') && rowsOf('en')[0].html.includes('Dec 2026'));
});

test('HTML in a note is text', () => {
	for (const l of locales) {
		assert.ok(mainOf(l).includes('&lt;b&gt;hi&lt;/b&gt;'), l);
		assert.ok(!/<b\b/.test(mainOf(l)), l);
	}
});

test('a signer link is safe and private', () => {
	for (const l of locales) {
		rowsOf(l).forEach(({ html }, i) => {
			const links = tags(html, 'a');
			assert.deepEqual(links.map((a) => attr(a, 'href')), expected[i].website ? [expected[i].website] : [], l);
			for (const a of links) {
				assert.equal(attr(a, 'rel'), 'nofollow ugc noopener');
				assert.equal(attr(a, 'target'), '_blank');
				assert.equal(attr(a, 'data-track'), 'guestbook_link_click');
				// Every other data-* is sent with the event, so there is none (Astro's own is skipped by the tracker).
				assert.deepEqual(a.match(/\sdata-(?!astro-cid)[\w-]+/g), [' data-track']);
				assert.ok(html.includes(dicts[l].site.footer.newTab.trim()), `${l}: new tab notice`);
			}
		});
	}
});

test('form and list are left out of session replay', () => {
	for (const l of locales) {
		const main = mainOf(l);
		assert.match(tags(signMainOf(l), 'guestbook-form')[0], /class="[^"]*\bph-no-capture\b/, `${l} form`);
		const list = main.match(/<(\w+)\b[^>]*class="[^"]*\bph-no-capture\b[^"]*"[^>]*>(?:(?!<\/\1>)[\s\S])*<li\b[^>]*data-country/);
		assert.ok(list, `${l} list`);
	}
});

test('only the sign pages allow Turnstile', () => {
	const pages = readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html'));
	assert.ok(pages.length > 2);
	assert.deepEqual(pages.filter((f) => read(f).includes('challenges.cloudflare.com')).sort(), Object.values(signFiles).sort());
	for (const l of locales) {
		const csp = read(signFiles[l]).match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)[1];
		const directive = (name) => csp.split(';').map((d) => d.trim().split(/\s+/)).find(([n]) => n === name) ?? [];
		assert.ok(directive('script-src').includes('https://challenges.cloudflare.com'), `${l} script-src`);
		assert.ok(directive('script-src').includes("'self'"), `${l} script-src keeps the site's own scripts`);
		assert.deepEqual(directive('frame-src'), ['frame-src', 'https://challenges.cloudflare.com'], `${l} frame-src`);
	}
});

test('every control has a label', () => {
	for (const l of locales) {
		const form = formOf(l);
		const { fields } = dicts[l].guestbook;
		const texts = [fields.name, fields.note, fields.country, fields.website];
		CONTROLS.forEach((id, i) => {
			assert.equal(form.match(new RegExp(`<(?:input|textarea|select)\\b[^>]*\\sid="${id}"`, 'g'))?.length, 1, `${l}: ${id}`);
			const label = form.match(new RegExp(`<label\\b[^>]*\\sfor="${id}"[^>]*>([^<]*)</label>`));
			assert.equal(label?.[1].trim(), texts[i], `${l}: label of ${id}`);
			assert.match(form, new RegExp(`\\sid="${id}-error"`), `${l}: error of ${id}`);
		});
	}
});

test('autofill cannot fill the trap field', () => {
	for (const l of locales) {
		const [, input] = formOf(l).match(/<div\b[^>]*\saria-hidden="true"[^>]*>\s*(<input\b[^>]*>)\s*<\/div>/);
		assert.equal(attr(input, 'name'), 'contact_reason');
		assert.equal(attr(input, 'autocomplete'), 'off');
		assert.equal(attr(input, 'tabindex'), '-1');
	}
});

test('the button is disabled until the script runs', () => {
	for (const l of locales) {
		const buttons = [...formOf(l).matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
		assert.equal(buttons.length, 1, l);
		assert.match(buttons[0][1], /\sdisabled(?=[\s=>]|$)/, l);
		assert.match(buttons[0][1], /\stype="submit"/, l);
		assert.equal(buttons[0][2].trim(), dicts[l].guestbook.send);
		assert.ok(formOf(l).match(/<noscript>[\s\S]*?<\/noscript>/)[0].includes(dicts[l].guestbook.noScript), `${l} noscript`);
	}
});

test('the removal link is not a contact conversion', () => {
	for (const l of locales) {
		const mails = tags(mainOf(l), 'a').filter((a) => attr(a, 'href')?.startsWith('mailto:'));
		assert.equal(mails.length, 1, l);
		assert.equal(attr(mails[0], 'href'), `mailto:${site.email}`);
		assert.equal(attr(mails[0], 'data-track'), 'guestbook_removal_click');
	}
});

test('the privacy line links the Turnstile addendum', () => {
	for (const l of locales) {
		const { before, link } = dicts[l].guestbook.privacy;
		const form = formOf(l);
		assert.ok(form.includes(before), `${l} text`);
		const anchor = form.match(/<a\b[^>]*href="https:\/\/www\.cloudflare\.com\/turnstile-privacy-policy\/"[^>]*>([^<]*)/);
		assert.equal(anchor?.[1].trim(), link, l);
	}
});

test('the filter lists only countries with signatures, with their count', () => {
	for (const l of locales) {
		const [filter] = mainOf(l).match(/<country-filter\b[\s\S]*<\/country-filter>/);
		// Hidden until the script runs.
		assert.match(tags(filter, 'country-filter')[0], /\shidden(?=[\s=>])/, l);
		const id = attr(tags(filter, 'select')[0], 'id');
		const { label, all, none } = dicts[l].guestbook.filter;
		assert.equal(filter.match(new RegExp(`<label\\b[^>]*\\sfor="${id}"[^>]*>([^<]*)</label>`))?.[1].trim(), label, l);

		const counts = new Map();
		for (const { country } of rowsOf(l)) counts.set(country, (counts.get(country) ?? 0) + 1);
		const options = [...filter.matchAll(/<option\b[^>]*\svalue="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map(([, value, text]) => [value, text.trim()]);
		assert.deepEqual(options[0], ['all', all], l);
		const groups = [...counts].map(([value, count]) => [value, `${value === 'none' ? none : countryName(value.toUpperCase(), l)} (${count})`]);
		assert.deepEqual(options.slice(1).sort(), groups.sort(), l);
		assert.equal(options.at(-1)[0], 'none', `${l}: no country goes last`);
	}
});

test('the language link can be found by the filter', () => {
	for (const l of locales) {
		const marked = tags(read(files[l]), 'a').filter((a) => /\sdata-lang-link(?=[\s=>])/.test(a));
		assert.deepEqual(marked.map((a) => attr(a, 'href')), [`/${files[l === 'es' ? 'en' : 'es'].replace('index.html', '')}`], l);
	}
});

test('the form announces a signature with the event analytics listens to', () => {
	// The name is written on both sides: a shared module would add a request to every page.
	const scripts = tags(read(signFiles.es), 'script').map((tag) => attr(tag, 'src')).filter(Boolean);
	const code = (name) => readFileSync(join(dist, scripts.find((src) => src.includes(name))), 'utf8');
	for (const name of ['GuestbookForm.astro', 'Analytics.astro']) assert.match(code(name), /["'`]guestbook:signed["'`]/, name);
});

test('the list invites to sign', () => {
	for (const l of locales) {
		const main = mainOf(l);
		assert.ok(!main.includes('<guestbook-form'), `${l}: no form on the list`);
		const links = [...main.matchAll(/<a\b[^>]*\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].filter(([, href]) => href === `/${l}/guestbook/sign/`);
		assert.equal(links.length, 1, l);
		assert.equal(links[0][2].trim(), dicts[l].guestbook.cta, l);
		assert.ok(links[0].index < main.search(/<li\b[^>]*data-country/), `${l}: before the signatures`);
	}
});

test('the sign page is a noindex subpage', () => {
	for (const [l, other] of [['es', 'en'], ['en', 'es']]) {
		const html = read(signFiles[l]);
		const meta = tags(html, 'meta').find((tag) => attr(tag, 'name') === 'robots');
		assert.equal(meta && attr(meta, 'content'), 'noindex', l);
		const canonical = tags(html, 'link').find((tag) => attr(tag, 'rel') === 'canonical');
		assert.equal(attr(canonical, 'href'), `${site.url}/${l}/guestbook/sign/`, l);
		const langLinks = tags(html, 'a').filter((a) => /\sdata-lang-link(?=[\s=>])/.test(a));
		assert.deepEqual(langLinks.map((a) => attr(a, 'href')), [`/${other}/guestbook/sign/`], l);
		const main = signMainOf(l);
		const back = tags(main, 'a').find((a) => attr(a, 'class')?.split(' ').includes('back-link'));
		assert.equal(back && attr(back, 'href'), `/${l}/guestbook/`, l);
		assert.equal(main.match(/<h1\b[^>]*>([^<]*)<\/h1>/)?.[1].trim(), dicts[l].guestbook.sign.title, l);
	}
});

test('the thank-you view starts hidden', () => {
	for (const l of locales) {
		const [view] = formOf(l).match(/<div\b[^>]*\sdata-thanks[\s\S]*<\/guestbook-form>/) ?? [''];
		assert.match(tags(view, 'div')[0] ?? '', /\shidden(?=[\s=>])/, `${l}: hidden`);
		const { title, message } = dicts[l].guestbook.thanks;
		assert.equal(view.match(/<h1\b[^>]*>([^<]*)<\/h1>/)?.[1].trim(), title, l);
		assert.equal(view.match(/<p\b[^>]*>([^<]*)<\/p>/)?.[1].trim(), message, l);
		assert.deepEqual(tags(view, 'a').map((a) => attr(a, 'href')), [`/${l}/guestbook/`], l);
	}
});
