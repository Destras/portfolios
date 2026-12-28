interface ImportMetaEnv {
	/** PostHog project API key (public, `phc_…`). Unset = no tracking. Read at build time. */
	readonly PUBLIC_POSTHOG_KEY?: string;
	/** Guestbook (src/lib/guestbook/config.ts): all four set = on, none = off. Read at build time. */
	readonly GUESTBOOK_ACCOUNT_ID?: string;
	readonly GUESTBOOK_DATABASE_ID?: string;
	/** Secret, D1 read only. */
	readonly GUESTBOOK_READ_TOKEN?: string;
	readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}

/** The running Astro command, defined by src/lib/guestbook/command.ts. */
declare const __ASTRO_COMMAND__: string | undefined;

/** GUESTBOOK_SAMPLE=1 in the shell, defined by src/lib/guestbook/command.ts. */
declare const __GUESTBOOK_SAMPLE__: boolean | undefined;
