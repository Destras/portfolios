import type { Locale } from '../../i18n/locales.ts';
import { countryName } from './countries.ts';
import type { SignatureValue } from './rules.ts';

export type Signature = SignatureValue & { id: number; createdAt: string };

const NO_COUNTRY = 'none';

/** How a country is written in `data-country` and in the URL: a lowercase code, or `none`. */
export function countryValue(country: string | null): string {
	return country?.toLowerCase() ?? NO_COUNTRY;
}

export function sortNewest(entries: readonly Signature[]): Signature[] {
	return entries.toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id);
}

/** Only countries with signatures, by name, then the ones without a country. */
export function countByCountry(
	entries: readonly Signature[],
	locale: Locale,
	noCountryLabel: string,
): { value: string; label: string; count: number }[] {
	const counts = new Map<string | null, number>();
	for (const { country } of entries) counts.set(country, (counts.get(country) ?? 0) + 1);

	const collator = new Intl.Collator(locale);
	const withoutCountry = counts.get(null);
	const countries = [...counts]
		.flatMap(([code, count]) => (code ? [{ value: countryValue(code), label: countryName(code, locale), count }] : []))
		.sort((a, b) => collator.compare(a.label, b.label));
	return withoutCountry ? [...countries, { value: NO_COUNTRY, label: noCountryLabel, count: withoutCountry }] : countries;
}
