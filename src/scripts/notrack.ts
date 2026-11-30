/**
 * The owner's opt-out (src/pages/notrack.astro). Two copies of one flag: localStorage, read by the browser tracking
 * (src/lib/analytics/index.ts), and a cookie, for server-side tracking that can't see localStorage.
 * No DOM access here, so Node can test it.
 */
export const NOTRACK_KEY = 'notrack';

const YEAR_IN_SECONDS = 31536000;

/** The `document.cookie` string that sets the flag for a year, or deletes it. */
export function notrackCookie(on: boolean): string {
	return `${NOTRACK_KEY}=${on ? '1' : ''}; Path=/; Max-Age=${on ? YEAR_IN_SECONDS : 0}; SameSite=Lax; Secure`;
}
