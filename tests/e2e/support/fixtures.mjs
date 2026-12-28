import { test as base, expect } from '@playwright/test';
import { createProject } from './project.mjs';

export { expect };

/** Turnstile's browser script, with a visitor who always passes. */
const TURNSTILE = `(() => {
	let options;
	window.turnstile = {
		render: (container, given) => ((options = given), 'e2e'),
		execute: () => setTimeout(() => options.callback('e2e-token')),
		reset: () => {},
		remove: () => {},
	};
})()`;

export const test = base.extend({
	/** An isolated copy of the project. At the end, nothing may have tried to leave the machine. */
	project: async ({}, use, testInfo) => {
		const project = await createProject();
		try {
			await use(project);
			if (testInfo.status !== testInfo.expectedStatus) await testInfo.attach('log', { body: project.log(), contentType: 'text/plain' });
			expect(project.cloud.escaped, 'requests to the outside').toEqual([]);
		} finally {
			await project.remove();
		}
	},

	/** The browser: outside hosts are blocked, and errors on the page fail the test. */
	page: async ({ page, project }, use) => {
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('console', (message) => {
			if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) errors.push(message.text());
		});
		await page.route('**/*', (route) => {
			const url = new URL(route.request().url());
			if (url.hostname === '127.0.0.1') return route.continue();
			if (url.origin === 'https://challenges.cloudflare.com' && url.pathname === '/turnstile/v0/api.js') {
				return route.fulfill({ contentType: 'text/javascript', body: TURNSTILE });
			}
			project.cloud.escaped.push(url.href);
			return route.abort();
		});
		await use(page);
		expect(errors, 'errors on the page').toEqual([]);
	},
});
