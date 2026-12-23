import raw from '../data/changelog.json';
import { parseChangelog } from './changelog';

/** Every version, newest first. The only way to read the changelog: importing it is what makes a broken entry fail the build. */
export const changelog = parseChangelog(raw);

/** Without entries (a fresh fork), there is no Changelog page and no link to it. */
export const hasChangelog = changelog.length > 0;
