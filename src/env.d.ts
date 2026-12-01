interface ImportMetaEnv {
	/** PostHog project API key (public, `phc_…`). Unset = no tracking. Read at build time. */
	readonly PUBLIC_POSTHOG_KEY?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
