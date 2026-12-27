import { isCountryCode } from './countries.ts';

export const NAME_LIMIT = 40;
export const NOTE_LIMIT = 280;

// In UTF-16 units: stops thousands of marks from hiding inside one grapheme.
const NAME_UNIT_LIMIT = 200;
const NOTE_UNIT_LIMIT = 2000;
const WEBSITE_LIMIT = 300;

export type FieldName = 'name' | 'country' | 'note' | 'website';
export type FieldCode = 'required' | 'too_long' | 'invalid';
export type FieldErrors = Partial<Record<FieldName, FieldCode>>;

export interface SignatureValue {
	name: string;
	country: string | null;
	note: string;
	website: string | null;
}

// Control and text direction characters, and halves of a broken emoji. Whitespace ones are left to become spaces; the emoji joiner (U+200D) stays.
const UNWANTED = /(?!\s)[\p{Cc}\p{Surrogate}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;
// Letters and symbols that draw nothing: ignored when looking for something visible.
const BLANK = /[\p{Default_Ignorable_Code_Point}\u2800]/gu;
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

export function cleanText(input: unknown): string {
	if (typeof input !== 'string') return '';
	// NFC goes after the removal, so a removed character cannot keep a letter and its accent apart.
	return input.replace(UNWANTED, '').replace(/\s+/g, ' ').normalize('NFC').trim();
}

export function countGraphemes(text: string): number {
	return [...new Intl.Segmenter().segment(text)].length;
}

function textError(text: string, limit: number, unitLimit: number): FieldCode | undefined {
	if (!VISIBLE.test(text.replace(BLANK, ''))) return 'required';
	if (text.length > unitLimit || countGraphemes(text) > limit) return 'too_long';
}

/** The address to store, or null if it cannot be accepted. */
function parseWebsite(text: string): string | null {
	let url: URL;
	try {
		// Not URL.parse: the browser form runs this too, and older browsers lack it.
		url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
	} catch {
		return null;
	}
	if (!/[^.]\.[^.]/.test(url.hostname) || url.username || url.password) return null;
	return url.href.length <= WEBSITE_LIMIT ? url.href : null;
}

export function validateSignature(
	input: unknown,
): { ok: true; value: SignatureValue } | { ok: false; errors: FieldErrors } {
	const fields = (input ?? {}) as Partial<Record<FieldName, unknown>>;
	const name = cleanText(fields.name);
	const note = cleanText(fields.note);
	const code = cleanText(fields.country).toUpperCase();
	const address = cleanText(fields.website);
	const website = address ? parseWebsite(address) : null;

	const errors: FieldErrors = {};
	const nameError = textError(name, NAME_LIMIT, NAME_UNIT_LIMIT);
	if (nameError) errors.name = nameError;
	const noteError = textError(note, NOTE_LIMIT, NOTE_UNIT_LIMIT);
	if (noteError) errors.note = noteError;
	if (code && !isCountryCode(code)) errors.country = 'invalid';
	if (address && !website) errors.website = 'invalid';

	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return { ok: true, value: { name, country: code || null, note, website } };
}
