export type GuestbookMode =
	| { mode: 'off' }
	| { mode: 'sample'; siteKey: string }
	| { mode: 'on'; accountId: string; databaseId: string; readToken: string; siteKey: string };

/** Turnstile's public test key: invisible widget, always passes. */
const TEST_SITE_KEY = '1x00000000000000000000BB';

const NAMES = ['GUESTBOOK_ACCOUNT_ID', 'GUESTBOOK_DATABASE_ID', 'GUESTBOOK_READ_TOKEN', 'PUBLIC_TURNSTILE_SITE_KEY'] as const;

export function guestbookMode(env: Record<string, string | undefined>, flags: { dev: boolean; sample: boolean }): GuestbookMode {
	if (flags.dev || flags.sample) return { mode: 'sample', siteKey: TEST_SITE_KEY };

	const missing = NAMES.filter((name) => !env[name]);
	if (missing.length === NAMES.length) return { mode: 'off' };
	if (missing.length > 0) throw new Error(`Guestbook is half configured. Missing: ${missing.join(', ')}`);

	const [accountId, databaseId, readToken, siteKey] = NAMES.map((name) => env[name] as string);
	return { mode: 'on', accountId, databaseId, readToken, siteKey };
}
