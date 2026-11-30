/**
 * The only file that talks to PostHog: the rest of the site calls `track()`.
 * posthog-js is loaded with a dynamic import, so a visit that isn't tracked never downloads it.
 */
import type { PostHog } from 'posthog-js';
import { site } from '../../data/site';
import { NOTRACK_KEY } from '../../scripts/notrack';
import { INGEST_PATH, POSTHOG_UI_HOST } from './config';
import { readFlag, shouldTrack, type EventProps } from './rules';

type QueuedEvent = { name: string; props: EventProps; beacon: boolean };

let state: 'pending' | 'on' | 'off' = 'pending';
let posthog: PostHog | null = null;
let queue: QueuedEvent[] = [];

/** Production host, a key at build time, not an automated browser, and not opted out on /notrack/. */
export function isTrackingEnabled(): boolean {
	if (typeof window === 'undefined') return false;
	return shouldTrack({
		hostname: location.hostname,
		siteUrl: site.url,
		key: import.meta.env.PUBLIC_POSTHOG_KEY,
		webdriver: navigator.webdriver,
		notrack: readFlag(() => localStorage.getItem(NOTRACK_KEY)),
	});
}

export async function initAnalytics(): Promise<void> {
	const key = import.meta.env.PUBLIC_POSTHOG_KEY;
	if (!isTrackingEnabled() || !key) {
		state = 'off';
		queue = [];
		return;
	}

	const { default: client } = await import('posthog-js');
	client.init(key, {
		api_host: INGEST_PATH,
		ui_host: POSTHOG_UI_HOST,
		// No cookies: the session lasts as long as the tab, and a visitor isn't followed across days.
		persistence: 'sessionStorage',
		person_profiles: 'identified_only',
		autocapture: false,
		// Sent by autotrack.ts.
		capture_pageview: false,
		capture_pageleave: true,
		capture_performance: { web_vitals: true },
		session_recording: { maskAllInputs: true },
	});
	// Added to every event.
	client.register({ lang: document.documentElement.lang || 'unknown' });

	posthog = client;
	state = 'on';
	for (const event of queue) send(event);
	queue = [];
}

function send({ name, props, beacon }: QueuedEvent): void {
	posthog?.capture(name, props, beacon ? { transport: 'sendBeacon' } : undefined);
}

/**
 * The only way to send an event from the site.
 * `beacon`: the page may be unloading (a click on a link, the tab being hidden).
 */
export function track(name: string, props: EventProps = {}, { beacon = false }: { beacon?: boolean } = {}): void {
	if (import.meta.env.DEV) {
		// Nothing is sent outside production: the console is how the markup gets checked.
		console.log('[analytics]', name, props);
		return;
	}
	const event = { name, props, beacon };
	if (state === 'on') send(event);
	// Events from before posthog-js finished loading.
	else if (state === 'pending') queue.push(event);
}
