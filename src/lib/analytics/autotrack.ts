/** DOM listeners that turn clicks, scroll, visible time and a saved signature into `track()` calls. The decisions are in rules.ts. */
import { track } from './index';
import { fallbackClickEvent, linkLabel, newThresholds, propsFromDataset, scrollPercent } from './rules';

// Engagement events wait for a real interaction: it filters bots that run JS but never use the page.
let interacted = false;
const onInteract = new Set<() => void>();

function markInteraction(): void {
	if (interacted) return;
	interacted = true;
	onInteract.forEach((callback) => callback());
}

function onClick(event: MouseEvent): void {
	const target = event.target instanceof Element ? event.target : null;

	// Tagged elements: data-track="cv_click" data-location="hero".
	const tagged = target?.closest<HTMLElement>('[data-track]');
	if (tagged?.dataset.track) {
		track(tagged.dataset.track, propsFromDataset(tagged.dataset), { beacon: true });
		return;
	}

	// Safety net for untagged mail and external links.
	const link = target?.closest<HTMLAnchorElement>('a[href]');
	const fallback = link && fallbackClickEvent(link, location.host, linkLabel({ ariaLabel: link.getAttribute('aria-label'), text: visibleText(link), title: link.title }));
	if (fallback) track(fallback.name, fallback.props, { beacon: true });
}

/** The text a sighted visitor reads: without the `.visually-hidden` hints for screen readers ("opens in a new tab"). */
function visibleText(element: Element): string {
	const copy = element.cloneNode(true) as Element;
	copy.querySelectorAll('.visually-hidden').forEach((hidden) => hidden.remove());
	return copy.textContent ?? '';
}

let listenersReady = false;
export function setupGlobalListeners(): void {
	if (listenersReady) return;
	listenersReady = true;
	for (const type of ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const) {
		addEventListener(type, markInteraction, { passive: true, capture: true });
	}
	document.addEventListener('click', onClick, { capture: true });
	// Sent by GuestbookForm.astro after a save. The event carries nothing, and nothing is read from it.
	document.addEventListener('guestbook:signed', () => track('guestbook_sign'));
}

let pageReady = false;
/** Once per page load: every navigation on this site is a full load (no client router). */
export function setupPage(): void {
	if (pageReady) return;
	pageReady = true;

	track('$pageview');

	// Scroll depth: each threshold once.
	const sentDepths = new Set<number>();
	let ticking = false;
	const checkScroll = () => {
		ticking = false;
		if (!interacted) return;
		const percent = scrollPercent(window.scrollY, window.innerHeight, document.documentElement.scrollHeight);
		for (const threshold of newThresholds(percent, sentDepths)) {
			sentDepths.add(threshold);
			track('scroll_depth', { percent: threshold });
		}
	};
	addEventListener(
		'scroll',
		() => {
			if (ticking) return;
			ticking = true;
			requestAnimationFrame(checkScroll);
		},
		{ passive: true },
	);
	// A page that fits in the viewport is fully seen without scrolling.
	onInteract.add(checkScroll);

	// Engaged time: one event per stretch with the tab visible. A visit's total is the sum over its session.
	let visibleSince: number | null = document.visibilityState === 'visible' ? performance.now() : null;
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState !== 'hidden') {
			visibleSince = performance.now();
			return;
		}
		if (visibleSince === null) return;
		const seconds = Math.round((performance.now() - visibleSince) / 1000);
		visibleSince = null;
		if (interacted && seconds > 0) track('engaged_time', { seconds }, { beacon: true });
	});
}
