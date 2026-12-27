/**
 * Cloudflare Worker that answers `/`, `/relay/*` and `/api/guestbook` (wrangler.jsonc: `assets.run_worker_first`).
 * Every other URL is served straight from the static assets in dist/ and never reaches this code.
 *
 * `/` redirects to /es/ or /en/ by Accept-Language (design/diseno-juaniw.md:66). It's a 307 with
 * `Cache-Control: no-store` and `Vary: Accept-Language`, so no browser or cache keeps one visitor's language for
 * another. The query string is kept, so campaign params on shared links survive the redirect.
 *
 * `/relay/*` is a reverse proxy to PostHog, so analytics requests stay on this domain (ad blockers block posthog.com).
 *
 * `/api/guestbook` receives the guestbook's signatures (worker/guestbook.ts).
 */
import { preferredLocale } from './i18n/acceptLanguage.ts';
import { INGEST_PATH, POSTHOG_API_HOST, POSTHOG_ASSET_HOST } from './lib/analytics/config.ts';
import { GUESTBOOK_PATH, handleGuestbook, type GuestbookEnv } from './worker/guestbook.ts';

/** The static assets binding (wrangler.jsonc). Declared here: the repo has no Workers types. */
interface Env extends GuestbookEnv {
	ASSETS: { fetch(request: Request): Promise<Response> };
}

export function redirectToPreferredLocale(request: Request): Response {
	const url = new URL(request.url);
	const locale = preferredLocale(request.headers.get('Accept-Language'));
	const location = new URL(`/${locale}/${url.search}`, url);

	// Not Response.redirect(): its headers are immutable, and we need Vary and Cache-Control.
	return new Response(null, {
		status: 307,
		headers: {
			Location: location.href,
			Vary: 'Accept-Language',
			'Cache-Control': 'no-store',
		},
	});
}

/** `/relay` and anything under `/relay/`, but not lookalikes such as `/relayed`. */
export function isIngestPath(pathname: string): boolean {
	return pathname === INGEST_PATH || pathname.startsWith(`${INGEST_PATH}/`);
}

/** The PostHog request that a proxied request turns into. The SDK and its remote config live on the assets host. */
export function upstreamRequest(request: Request): { url: string; init: RequestInit } {
	const url = new URL(request.url);
	const path = url.pathname.slice(INGEST_PATH.length) || '/';
	const host = path.startsWith('/static/') || path.startsWith('/array/') ? POSTHOG_ASSET_HOST : POSTHOG_API_HOST;

	const headers = new Headers(request.headers);
	// This domain's cookies (the notrack flag) are not PostHog's business.
	headers.delete('cookie');
	headers.set('host', host);
	// PostHog geolocates by this header; without it every visitor is at Cloudflare's datacenter.
	const ip = request.headers.get('CF-Connecting-IP');
	if (ip) headers.set('X-Forwarded-For', ip);

	const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
	return {
		url: `https://${host}${path}${url.search}`,
		init: { method: request.method, headers, body: hasBody ? request.body : undefined, redirect: 'follow' },
	};
}

export function proxyPostHog(request: Request): Promise<Response> {
	const { url, init } = upstreamRequest(request);
	return fetch(url, init);
}

export default {
	fetch(request: Request, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }): Response | Promise<Response> {
		const { pathname } = new URL(request.url);
		if (isIngestPath(pathname)) return proxyPostHog(request);
		if (pathname === GUESTBOOK_PATH) return handleGuestbook(request, env, ctx);
		if (pathname === '/') return redirectToPreferredLocale(request);
		return env.ASSETS.fetch(request);
	},
};
