import type { AstroIntegration } from 'astro';

/** Only `astro dev` counts: a missing value is not dev, so a build can never publish the samples by mistake. */
export const isDevCommand = (command: unknown) => command === 'dev';

/**
 * Hands the Astro command to mode.ts as `__ASTRO_COMMAND__`.
 * Not `import.meta.env.DEV`: that follows NODE_ENV, so it can be true during a build.
 */
export function commandIntegration(): AstroIntegration {
	return {
		name: 'guestbook-command',
		hooks: {
			'astro:config:setup': ({ command, updateConfig }) => {
				updateConfig({ vite: { define: { __ASTRO_COMMAND__: JSON.stringify(command) } } });
			},
		},
	};
}
