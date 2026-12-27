/** The country filter's decisions (docs/specs/guestbook-dev-spec.md §7). Values are those of `countryValue`, or `all`. */
const ALL = 'all';
const PARAM = 'country';

export function parseFilter(param: string | null, available: readonly string[]): string {
	const value = param?.toLowerCase() ?? ALL;
	return available.includes(value) ? value : ALL;
}

/** Sets or removes `country`. Cut by hand: URLSearchParams would re-encode the other parameters. */
export function withFilter(href: string, filter: string): string {
	const [, path, query = '', hash = ''] = href.match(/^([^?#]*)(?:\?([^#]*))?(#.*)?$/)!;
	const params = query.split('&').filter((pair) => pair && !new URLSearchParams(pair).has(PARAM));
	if (filter !== ALL) params.push(`${PARAM}=${encodeURIComponent(filter)}`);
	return `${path}${params.length ? `?${params.join('&')}` : ''}${hash}`;
}

export function matchesFilter(country: string, filter: string): boolean {
	return filter === ALL || country === filter;
}

/** With a single group there is nothing to filter. */
export function hasChoice(available: readonly string[]): boolean {
	return available.length > 1;
}

export function spokenCount(count: number, one: string, many: string): string {
	return count === 1 ? one : many.replace('{n}', String(count));
}
