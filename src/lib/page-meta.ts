import { site } from '../data/site.ts';

/** <title> of a section page: the page part (from the dictionary) plus the owner's name ("Uses · <name>"). */
export function pageTitle(part: string): string {
	return `${part} · ${site.name}`;
}

/** <title> of the home page: the owner's name plus the tagline from the dictionary ("<name> · <tagline>"). */
export function homeTitle(tagline: string): string {
	return `${site.name} · ${tagline}`;
}

/** <title> of a work detail page. Experiences add the role ("Harness — Senior Frontend Engineer"); a project's name is already descriptive. */
export function detailTitle({ name, role }: { name: string; role?: string }): string {
	return pageTitle(role ? `${name} — ${role}` : name);
}
