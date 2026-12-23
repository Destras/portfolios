import { getDictionary } from '../i18n/dictionaries';
import type { Locale } from '../i18n/locales';
import { localizedPath } from '../i18n/routes';
import { hasWriting } from './writing-entries';

export interface NavItem {
	key: 'about' | 'projects' | 'writing';
	label: string;
	href: string;
}

/** Header nav, in order. The 404 rows reuse it. Writing joins only when it has something to show, so no link points to a missing page. */
export async function getNavItems(locale: Locale): Promise<NavItem[]> {
	const { nav } = getDictionary(locale).site;
	const keys: NavItem['key'][] = (await hasWriting()) ? ['about', 'projects', 'writing'] : ['about', 'projects'];
	return keys.map((key) => ({ key, label: nav[key], href: localizedPath(key, locale) }));
}
