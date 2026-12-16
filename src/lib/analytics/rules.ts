/**
 * The decisions of the tracking code as pure functions: no DOM globals, no `import.meta.env`, so Node can test them.
 * The browser glue that calls them lives in index.ts and autotrack.ts.
 */
import { SCROLL_THRESHOLDS } from './config.ts';

export type EventProps = Record<string, string | number | boolean | null | undefined>;

/** An event waiting for posthog-js to load. `ts` and `url` are from the moment it happened: it may be sent from a later page. */
export interface QueuedEvent {
	id: string;
	name: string;
	props: EventProps;
	beacon: boolean;
	ts: number;
	url: string;
}

/** The hosts that count as production: the site's host with and without `www.`, whichever form `site.url` has. */
export function prodHosts(siteUrl: string): string[] {
	const apex = new URL(siteUrl).hostname.replace(/^www\./, '');
	return [apex, `www.${apex}`];
}

/** Reads an on/off flag from storage. A storage that throws (private mode, blocked cookies) reads as off. */
export function readFlag(read: () => string | null): boolean {
	try {
		return read() === '1';
	} catch {
		return false;
	}
}

/** Track only real visits to the production site: not dev, previews, forks without a key, automated browsers or the owner. */
export function shouldTrack(ctx: { hostname: string; siteUrl: string; key: string | undefined; webdriver: boolean; notrack: boolean }): boolean {
	return prodHosts(ctx.siteUrl).includes(ctx.hostname) && Boolean(ctx.key) && !ctx.webdriver && !ctx.notrack;
}

/**
 * Event properties of a `[data-track]` element: every other `data-*`, in snake_case (data-project-slug → project_slug).
 * Astro's own `data-astro-cid-*` (scoped styles) are skipped.
 */
export function propsFromDataset(dataset: Record<string, string | undefined>): Record<string, string> {
	const props: Record<string, string> = {};
	for (const [key, value] of Object.entries(dataset)) {
		if (key !== 'track' && !key.startsWith('astroCid') && value) props[key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)] = value;
	}
	return props;
}

/** Longest `label` sent with an event: enough to tell links apart, short enough to read in a breakdown. */
const MAX_LABEL_LENGTH = 100;

/**
 * What a link says, for analytics: its `aria-label`, else its text, else its `title`. Whitespace is collapsed and
 * long text is cut. Undefined when the link says nothing (an image with no alt, say).
 */
export function linkLabel(link: { ariaLabel: string | null; text: string; title: string }): string | undefined {
	for (const candidate of [link.ariaLabel, link.text, link.title]) {
		const label = candidate?.replace(/\s+/g, ' ').trim();
		if (label) return label.length > MAX_LABEL_LENGTH ? `${label.slice(0, MAX_LABEL_LENGTH - 1)}…` : label;
	}
	return undefined;
}

/** The event of a click on a link that has no `data-track`: a mail link or a link to another site. */
export function fallbackClickEvent(
	link: { protocol: string; host: string; hostname: string },
	pageHost: string,
	label?: string,
): { name: string; props: EventProps } | null {
	if (link.protocol === 'mailto:') return { name: 'email_click', props: { location: 'untagged' } };
	if (link.host && link.host !== pageHost) return { name: 'outbound_click', props: { domain: link.hostname, label } };
	return null;
}

/** The conversion event of a social profile link, by its host. Other profiles fall back to `outbound_click`. */
export function socialClickEvent(href: string): 'linkedin_click' | 'github_click' | null {
	if (!URL.canParse(href)) return null;
	const host = new URL(href).hostname.replace(/^www\./, '');
	if (host === 'linkedin.com') return 'linkedin_click';
	if (host === 'github.com') return 'github_click';
	return null;
}

/** How far down the page the bottom of the viewport is, 0–100. A page that fits in the viewport is fully seen. */
export function scrollPercent(scrollY: number, innerHeight: number, scrollHeight: number): number {
	if (scrollHeight <= innerHeight) return 100;
	return Math.min(100, ((scrollY + innerHeight) / scrollHeight) * 100);
}

/** Thresholds reached for the first time, ascending. 1% of tolerance: sub-pixel layouts stop just short of 100. */
export function newThresholds(percent: number, sent: ReadonlySet<number>): number[] {
	return SCROLL_THRESHOLDS.filter((t) => percent >= t - 1 && !sent.has(t));
}

/**
 * The events to send once posthog-js is ready: the ones a previous page stored because it unloaded before the SDK
 * arrived (a fast click on a link), then this page's own queue. An event in both is sent once: a page restored from
 * the back/forward cache still holds the queue it stored. A missing, corrupt or foreign stored value counts as empty.
 */
export function pendingEvents(stored: string | null, queue: readonly QueuedEvent[]): QueuedEvent[] {
	let parsed: unknown = null;
	try {
		parsed = stored ? JSON.parse(stored) : null;
	} catch {
		// Not ours, or truncated: ignore it.
	}
	const isEvent = (e: unknown): e is QueuedEvent =>
		typeof e === 'object' && e !== null && typeof (e as QueuedEvent).id === 'string' && typeof (e as QueuedEvent).name === 'string';
	const carried = Array.isArray(parsed) ? parsed.filter(isEvent) : [];
	const seen = new Set(carried.map((e) => e.id));
	return [...carried, ...queue.filter((e) => !seen.has(e.id))];
}
