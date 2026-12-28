// End-to-end tests of the guestbook (docs/superpowers/plans/2026-12-27-guestbook-e2e.md). Run: npm run test:e2e.
import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: '*.spec.mjs',
	fullyParallel: true,
	// Each test builds its own site and starts its own server.
	workers: 3,
	timeout: 90_000,
	expect: { timeout: 10_000 },
	retries: 0,
	reporter: 'list',
	use: { browserName: 'chromium', actionTimeout: 10_000, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
});
