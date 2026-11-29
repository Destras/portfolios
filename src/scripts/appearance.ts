/**
 * Theme and mode logic for the header's appearance selector (AppearanceMenu.astro).
 * Pure functions only, so it runs under `node --test`. No Astro imports: astro.config.mjs loads
 * this file through themeBootstrap.ts under plain Node.
 *
 * THEMES is the single list of themes. The pre-paint script (themeBootstrap.ts) is built from it, and the
 * theme CSS files in src/styles/themes/ are globbed by Layout.astro and 404.astro, so a new theme is one
 * entry here plus its CSS file.
 */

/** Theme ids are interpolated into a script and a CSS selector: keep them plain. */
export const THEME_ID_PATTERN = /^[a-z][a-z0-9-]*$/;

export type Mode = 'light' | 'dark';

/** Order = order in the selector. Names are proper nouns: not translated. */
export const THEMES = [
	{ id: 'salvia', name: 'Salvia' },
	{ id: 'brasa', name: 'Brasa' },
] as const;

export type Theme = (typeof THEMES)[number]['id'];

/** The default theme's CSS must use the `:root` selector, so the page is themed before any attribute is set. */
export const DEFAULT_THEME: Theme = THEMES[0].id;

/** A stored or attribute value as a theme; anything unknown falls back to the default. */
export function parseTheme(value: string | null | undefined): Theme {
	return THEMES.find((t) => t.id === value)?.id ?? DEFAULT_THEME;
}

/** A stored or attribute value as a forced mode; `null` means "follow the system". */
export function parseMode(value: string | null | undefined): Mode | null {
	return value === 'light' || value === 'dark' ? value : null;
}

/** The mode the visitor actually sees: the forced one, else the system's. */
export function effectiveMode(stored: Mode | null, systemDark: boolean): Mode {
	return stored ?? (systemDark ? 'dark' : 'light');
}

/**
 * Whether to cross-fade with the View Transitions API. Reduced motion has to be checked here:
 * the global `*` rule in base.css doesn't reach the ::view-transition-* pseudo-elements.
 */
export function shouldAnimate(env: { hasViewTransitions: boolean; reducedMotion: boolean }): boolean {
	return env.hasViewTransitions && !env.reducedMotion;
}

/**
 * Picking a theme closes the popover only with a pointer. Arrow keys fire `change` on every step
 * inside a radio group, so closing on keyboard changes would close it on the first keypress.
 */
export function closesOnThemePick(pointer: boolean): boolean {
	return pointer;
}
