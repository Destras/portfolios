import { isDevCommand } from './command.ts';
import { guestbookMode } from './config.ts';

// Server only: it holds the read token. Each value is named so Vite can fill it in.
export const guestbook = guestbookMode(
	{
		GUESTBOOK_ACCOUNT_ID: import.meta.env.GUESTBOOK_ACCOUNT_ID,
		GUESTBOOK_DATABASE_ID: import.meta.env.GUESTBOOK_DATABASE_ID,
		GUESTBOOK_READ_TOKEN: import.meta.env.GUESTBOOK_READ_TOKEN,
		PUBLIC_TURNSTILE_SITE_KEY: import.meta.env.PUBLIC_TURNSTILE_SITE_KEY,
	},
	// Both come from command.ts. A missing value counts as a normal build.
	{
		dev: isDevCommand(typeof __ASTRO_COMMAND__ === 'string' ? __ASTRO_COMMAND__ : undefined),
		sample: typeof __GUESTBOOK_SAMPLE__ === 'boolean' && __GUESTBOOK_SAMPLE__,
	},
);

export const hasGuestbook = guestbook.mode !== 'off';
