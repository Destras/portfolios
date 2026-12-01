/**
 * Analytics constants shared by the browser module and the Worker (docs/superpowers/plans/2026-11-30-posthog-tracking.md).
 * No `astro:*` imports and no `import.meta.env`, so src/worker.ts and Node tests can import it.
 */

/**
 * First-party path the browser sends events to; the Worker forwards it to PostHog (src/worker.ts, wrangler.jsonc).
 * Not `/ingest`: EasyPrivacy, uBlock and AdGuard block that prefix (checked 2026-11-30). `/relay` is on none of them.
 */
export const INGEST_PATH = '/relay';

/** Region of the PostHog project. The three hosts below follow it. */
export const POSTHOG_REGION: 'us' | 'eu' = 'us';

export const POSTHOG_API_HOST = `${POSTHOG_REGION}.i.posthog.com`;
export const POSTHOG_ASSET_HOST = `${POSTHOG_REGION}-assets.i.posthog.com`;
export const POSTHOG_UI_HOST = `https://${POSTHOG_REGION}.posthog.com`;

/** Events that count as a contact conversion. email_copy and contact_form_submit have no UI yet. */
export const CONVERSION_EVENTS = ['cv_click', 'email_click', 'email_copy', 'linkedin_click', 'contact_form_submit'] as const;

/** Tracked, but not part of the conversion rate. */
export const SECONDARY_CONVERSION_EVENTS = ['github_click'] as const;

export const SCROLL_THRESHOLDS = [25, 50, 75, 100] as const;
