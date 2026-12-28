import type { AstroIntegration } from 'astro';

/** Only `astro dev` counts: a missing value is not dev, so a build can never publish the samples by mistake. */
export const isDevCommand = (command: unknown) => command === 'dev';

/** Stops a build of the made-up signatures anywhere but dist-sample/: a deploy publishes dist/. */
export function checkSampleBuild({ command, sample, outDir, root }: { command: unknown; sample: boolean; outDir: URL; root: URL }) {
	if (command !== 'build' || !sample || outDir.href === new URL('dist-sample/', root).href) return;
	throw new Error('GUESTBOOK_SAMPLE=1 only builds into dist-sample/. Unset it, or run npm run build:guestbook-sample.');
}

/**
 * Hands the Astro command and the sample flag to mode.ts, and checks where a sample build goes.
 * Not `import.meta.env.DEV`: that follows NODE_ENV, so it can be true during a build.
 * The flag is read once, here: later in a build Astro copies .env into process.env, and only the shell may turn it on.
 */
export function commandIntegration(env: Record<string, string | undefined> = process.env): AstroIntegration {
	let astroCommand: string | undefined;
	let sample = false;
	return {
		name: 'guestbook-command',
		hooks: {
			'astro:config:setup': ({ command, updateConfig }) => {
				astroCommand = command;
				sample = env.GUESTBOOK_SAMPLE === '1';
				updateConfig({ vite: { define: { __ASTRO_COMMAND__: JSON.stringify(command), __GUESTBOOK_SAMPLE__: JSON.stringify(sample) } } });
			},
			'astro:config:done': ({ config }) => {
				checkSampleBuild({ command: astroCommand, sample, outDir: config.outDir, root: config.root });
			},
		},
	};
}
