import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandIntegration, isDevCommand } from './command.ts';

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
