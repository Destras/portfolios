/** What the signing form decides in the browser (docs/specs/guestbook-dev-spec.md §7). The DOM and Turnstile stay in GuestbookForm.astro. */
import { NOTE_LIMIT, validateSignature, type FieldErrors, type FieldName, type SignatureValue } from './rules.ts';

/** localStorage key of the last note sent. */
const LAST_KEY = 'guestbook_last';
/** Characters left from which the counter is also spoken. */
const SPOKEN_FROM = 20;

const FIELD_MESSAGES = {
	name: { required: 'nameRequired', too_long: 'nameTooLong' },
	note: { required: 'noteRequired', too_long: 'noteTooLong' },
	country: { invalid: 'countryInvalid' },
	website: { invalid: 'websiteInvalid' },
} as const;

type Values<T> = T extends unknown ? T[keyof T] : never;
/** Keys of the dictionary's `guestbook.errors`. */
export type FieldMessage = Values<(typeof FIELD_MESSAGES)[FieldName]> | 'repeated';
export type GeneralMessage = 'rateLimited' | 'failed';
export type FieldMessages = Partial<Record<FieldName, FieldMessage>>;

/** What the controls hold, as typed. */
export type FormInput = Record<FieldName, string>;

export interface Attempt {
	id: string;
	/** The content the id belongs to. */
	key: string;
}

export type Answer =
	| { kind: 'saved' }
	| { kind: 'fields'; errors: FieldErrors }
	| { kind: 'general'; message: GeneralMessage };

function messageOf(field: string, code: unknown): FieldMessage | undefined {
	const codes: Record<string, FieldMessage> | undefined = FIELD_MESSAGES[field as FieldName];
	return codes?.[code as string];
}

/** A retry of the same content keeps its id, so the server saves it once. */
export function nextAttempt(previous: Attempt | null, value: SignatureValue, newId: () => string): Attempt {
	const key = JSON.stringify([value.name, value.country, value.note, value.website]);
	return previous?.key === key ? previous : { id: newId(), key };
}

const lastKey = ({ name, note }: SignatureValue) => JSON.stringify([name, note]);

export function isRepeated(storage: Pick<Storage, 'getItem'>, value: SignatureValue): boolean {
	try {
		return storage.getItem(LAST_KEY) === lastKey(value);
	} catch {
		return false;
	}
}

export function rememberSent(storage: Pick<Storage, 'setItem'>, value: SignatureValue): void {
	try {
		storage.setItem(LAST_KEY, lastKey(value));
	} catch {
		// Storage blocked: the repeated note is not detected.
	}
}

export function toMessages(errors: FieldErrors): FieldMessages {
	return Object.fromEntries(Object.entries(errors).map(([field, code]) => [field, messageOf(field, code)]));
}

export function checkForm(
	input: FormInput,
	storage: Pick<Storage, 'getItem'>,
): { ok: true; value: SignatureValue } | { ok: false; messages: FieldMessages } {
	const result = validateSignature(input);
	if (!result.ok) return { ok: false, messages: toMessages(result.errors) };
	if (isRepeated(storage, result.value)) return { ok: false, messages: { note: 'repeated' } };
	return result;
}

/** The messages to show after a change in one field. Only a note over the limit gets a message it did not have. */
export function recheck(
	shown: FieldMessages,
	changed: FieldName,
	input: FormInput,
	storage: Pick<Storage, 'getItem'>,
): FieldMessages {
	const result = checkForm(input, storage);
	const found = result.ok ? {} : result.messages;
	const next = { ...shown };
	const update = (field: FieldName) => {
		if (found[field]) next[field] = found[field];
		else delete next[field];
	};
	if (shown[changed] || (changed === 'note' && found.note === 'noteTooLong')) update(changed);
	// It sits next to the note, but the name counts too.
	if (changed === 'name' && shown.note === 'repeated' && found.note !== 'repeated') delete next.note;
	return next;
}

/** What the counter's live region says for a note of this length. */
export function spokenCounter(length: number, texts: { charactersLeft: string; characterLeft: string; tooLong: string }): string {
	const left = NOTE_LIMIT - length;
	if (left > SPOKEN_FROM) return '';
	if (left < 0) return texts.tooLong;
	return left === 1 ? texts.characterLeft : texts.charactersLeft.replace('{n}', String(left));
}

export function readAnswer(status: number, body: unknown): Answer {
	const { ok, fields } = (body ?? {}) as { ok?: unknown; fields?: unknown };
	if (status === 201 && ok === true) return { kind: 'saved' };
	if (status === 429) return { kind: 'general', message: 'rateLimited' };
	if (status === 422) {
		// Only what the form can show: with nothing to show, the visitor would see no answer at all.
		const errors = Object.fromEntries(Object.entries(fields ?? {}).filter(([field, code]) => messageOf(field, code)));
		if (Object.keys(errors).length > 0) return { kind: 'fields', errors };
	}
	return { kind: 'general', message: 'failed' };
}

/** While `run` is going, more calls do nothing. */
export function oneAtATime(run: () => Promise<void>): () => Promise<void> {
	let running = false;
	return async () => {
		if (running) return;
		running = true;
		try {
			await run();
		} finally {
			running = false;
		}
	};
}

/** An unexpected exception becomes a message the visitor can see. */
export async function orFailed<T>(run: () => Promise<T>): Promise<T | { kind: 'general'; message: GeneralMessage }> {
	try {
		return await run();
	} catch {
		return { kind: 'general', message: 'failed' };
	}
}

/** Rejects, and aborts the signal, if `run` has not finished in `timeout` milliseconds. */
export async function withLimit<T>(timeout: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
	const controller = new AbortController();
	let timer: ReturnType<typeof setTimeout> | undefined;
	const limit = new Promise<never>((_, reject) => {
		timer = setTimeout(() => {
			controller.abort();
			reject(new Error('Time limit reached'));
		}, timeout);
	});
	try {
		return await Promise.race([run(controller.signal), limit]);
	} finally {
		clearTimeout(timer);
	}
}

/** Shares one load between calls, and keeps it once it works. After a failure, or `dropPending`, the next `get` loads again. */
export function keepLoaded<T>(load: () => Promise<T>) {
	let current: { promise: Promise<T>; pending: boolean } | null = null;

	const get = (): Promise<T> => {
		if (current) return current.promise;
		const mine = { promise: load(), pending: true };
		current = mine;
		mine.promise.then(
			() => {
				mine.pending = false;
			},
			() => {
				// An old load that ends late leaves the newer one alone.
				if (current === mine) current = null;
			},
		);
		return mine.promise;
	};
	/** For a load that may never end. */
	const dropPending = () => {
		if (current?.pending) current = null;
	};

	return { get, dropPending };
}

/** Turns Turnstile's callbacks into one promise per request. A callback with no request waiting does nothing. */
export function tokenRequests(timeout: number) {
	let current: { resolve(token: string): void; reject(error: Error): void } | null = null;

	const succeed = (token: string) => {
		current?.resolve(token);
		current = null;
	};
	const fail = () => {
		current?.reject(new Error('No Turnstile token'));
		current = null;
	};

	/** `prepare` loads what `ask` needs. The time limit covers both. `onFail` runs if it ends without a token. */
	async function request<T>(prepare: () => Promise<T>, ask: (ready: T) => void, onFail?: () => void): Promise<string> {
		let timer: ReturnType<typeof setTimeout> | undefined;
		try {
			return await new Promise<string>((resolve, reject) => {
				const mine = { resolve, reject };
				current = mine;
				const failMine = () => {
					if (current === mine) fail();
				};
				timer = setTimeout(failMine, timeout);
				prepare()
					.then((ready) => {
						if (current === mine) ask(ready);
					})
					.catch(failMine);
			});
		} catch (error) {
			onFail?.();
			throw error;
		} finally {
			clearTimeout(timer);
		}
	}

	return { request, succeed, fail };
}
