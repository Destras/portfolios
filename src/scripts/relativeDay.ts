const DAY_MS = 86_400_000;

/**
 * How long ago a YYYY-MM-DD day was, for the visitor: "hoy", "ayer", "hace 3 días", "hace 2 semanas", "hace 1 año".
 * Counts calendar days up to the visitor's local date. A day that hasn't started for them yet reads as today.
 */
export function relativeDay(iso: string, today: Date, locale: string): string {
	const localDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
	const days = Math.max(0, Math.round((localDay - Date.parse(iso)) / DAY_MS));

	// `auto` says "hoy" and "ayer". Longer units keep the number: "el mes pasado" would be vaguer than "hace 1 mes".
	if (days < 7) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-days, 'day');

	const ago = new Intl.RelativeTimeFormat(locale);
	if (days < 30) return ago.format(-Math.floor(days / 7), 'week');
	// Twelve 30-day months are 360 days, short of a year.
	if (days < 365) return ago.format(-Math.min(11, Math.floor(days / 30)), 'month');
	return ago.format(-Math.floor(days / 365), 'year');
}
