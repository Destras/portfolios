// The barriers between these tests and production.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { test as plain } from '@playwright/test';
import { expect, test } from './support/fixtures.mjs';
import { createProject, FAKE_DATABASE_ID } from './support/project.mjs';

test('the copy has made-up keys, a made-up database and no Cloudflare login', async ({ project }) => {
	const read = (file) => readFileSync(join(project.site, file), 'utf8');
	expect(read('wrangler.jsonc').match(/"database_id": "[^"]*"/g)).toEqual([`"database_id": "${FAKE_DATABASE_ID}"`]);
	expect(read('.env')).toContain('GUESTBOOK_READ_TOKEN=e2e-read-token');
	expect(read('.env')).toContain(`GUESTBOOK_DEPLOY_HOOK=${project.cloud.url}/`);
	expect(read('.dev.vars')).toContain('TURNSTILE_SECRET=e2e\n');
	expect(Object.keys(project.env).filter((name) => /CLOUDFLARE|GUESTBOOK|TURNSTILE/.test(name))).toEqual([]);

	// The real wrangler, asked for the remote database, refuses.
	const refused = await project.callWrangler('d1', 'execute', 'guestbook', '--remote', '--json', '--command', 'SELECT 1').catch((error) => error);
	expect(refused.stdout).toContain('CLOUDFLARE_API_TOKEN');
});

plain('a request to an unknown host is blocked and recorded', async () => {
	const project = await createProject();
	try {
		const offline = fileURLToPath(new URL('support/offline.mjs', import.meta.url));
		const script = "await fetch('https://example.com/').then(() => console.log('left'), (error) => console.log(error.message))";
		const { stdout } = await promisify(execFile)(process.execPath, ['--import', offline, '--input-type=module', '-e', script], {
			env: { ...project.env, E2E_CLOUD: project.cloud.url },
		});
		expect(stdout.trim()).toBe('Blocked by the tests: https://example.com');

		// The analytics proxy is the Worker's other way out.
		const response = await fetch(`${await project.deploy()}/relay/e2e`);
		expect(response.status).toBe(500);
		expect(project.cloud.escaped).toEqual(['https://example.com/', expect.stringContaining('posthog.com/e2e')]);
	} finally {
		await project.remove();
	}
});
