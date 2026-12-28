import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSampleBuild, commandIntegration, isDevCommand } from './command.ts';

const root = new URL('file:///site/');
const dist = new URL('file:///site/dist/');
const distSample = new URL('file:///site/dist-sample/');
const refused = /GUESTBOOK_SAMPLE=1 only builds into dist-sample\/\. Unset it, or run npm run build:guestbook-sample\./;

test('only the dev command counts as dev', () => {
	assert.equal(isDevCommand('dev'), true);
	for (const command of ['build', 'sync', 'preview', 'development', '', undefined, null, true]) {
		assert.equal(isDevCommand(command), false, String(command));
	}
});

test('the integration hands the Astro command to the site code', () => {
	for (const command of ['dev', 'build', 'sync', 'preview']) {
		const updates = [];
		commandIntegration().hooks['astro:config:setup']({ command, updateConfig: (update) => updates.push(update) });
		assert.deepEqual(updates, [{ vite: { define: { __ASTRO_COMMAND__: JSON.stringify(command) } } }]);
	}
});

test('a sample build stops unless it goes to dist-sample/', () => {
	for (const outDir of [dist, root, new URL('file:///site/dist-sample/inner/'), new URL('file:///other/dist-sample/')]) {
		assert.throws(() => checkSampleBuild({ command: 'build', sample: true, outDir, root }), refused, outDir.href);
	}
	checkSampleBuild({ command: 'build', sample: true, outDir: distSample, root });
});

test('builds without the flag, and commands that publish nothing, are left alone', () => {
	checkSampleBuild({ command: 'build', sample: false, outDir: dist, root });
	for (const command of ['dev', 'sync', 'preview']) checkSampleBuild({ command, sample: true, outDir: dist, root });
});

test('the integration checks the final output folder of a sample build', () => {
	const run = (command, outDir, env) => {
		const { hooks } = commandIntegration(env);
		hooks['astro:config:setup']({ command, updateConfig: () => {} });
		hooks['astro:config:done']({ config: { outDir, root } });
	};
	assert.throws(() => run('build', dist, { GUESTBOOK_SAMPLE: '1' }), refused);
	run('build', distSample, { GUESTBOOK_SAMPLE: '1' });
	run('build', dist, {});
	run('dev', dist, { GUESTBOOK_SAMPLE: '1' });
});
