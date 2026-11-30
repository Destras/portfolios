/**
 * The only file that talks to PostHog: the rest of the site calls `track()`.
 * posthog-js is loaded with a dynamic import, so a visit that isn't tracked never downloads it.
 */
import type { PostHog } from 'posthog-js';
import { site } from '../../data/site';
import { NOTRACK_KEY } from '../../scripts/notrack';
import { INGEST_PATH, POSTHOG_UI_HOST } from './config';
import { pendingEvents, readFlag, shouldTrack, type EventProps, type QueuedEvent } from './rules';

/** sessionStorage key for events a page couldn't send before it unloaded. The next page sends them. */
const PENDING_KEY = 'analytics_pending';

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

	// A click on a link can unload the page before posthog-js arrives: hand the queue to the next page.
	addEventListener('pagehide', () => {
		if (state !== 'pending' || queue.length === 0) return;
		try {
			sessionStorage.setItem(PENDING_KEY, JSON.stringify(pendingEvents(sessionStorage.getItem(PENDING_KEY), queue)));
		} catch {
			// Storage blocked: these events are lost.
		}
	});

	let client: PostHog;
	try {
		client = (await import('posthog-js')).default;
	} catch {
		// The SDK didn't load (network, a content blocker): stop queueing.
		state = 'off';
		queue = [];
		return;
	}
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
	let carried: string | null = null;
	try {
		carried = sessionStorage.getItem(PENDING_KEY);
		sessionStorage.removeItem(PENDING_KEY);
	} catch {
		// Storage blocked: only this page's queue.
	}
	for (const event of pendingEvents(carried, queue)) send(event);
	queue = [];
}

function send({ name, props, beacon, ts, url }: QueuedEvent): void {
	posthog?.capture(
		name,
		// An event carried over from the previous page keeps that page's URL, not this one's.
		url === location.href ? props : { ...props, $current_url: url, $pathname: new URL(url).pathname },
		{ timestamp: new Date(ts), ...(beacon ? { transport: 'sendBeacon' as const } : {}) },
	);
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
	const event: QueuedEvent = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name, props, beacon, ts: Date.now(), url: location.href };
	if (state === 'on') send(event);
	// Events from before posthog-js finished loading.
	else if (state === 'pending') queue.push(event);
}
