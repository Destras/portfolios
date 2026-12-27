/**
 * `POST /api/guestbook`: saves a visitor's signature as pending and tells the owner by email.
 * Steps and answers: docs/specs/guestbook-dev-spec.md, section 5. Nothing here can read, approve or delete a signature.
 */
import { validateSignature } from '../lib/guestbook/rules.ts';
import { sendNotice } from './notify.ts';

export const GUESTBOOK_PATH = '/api/guestbook';

const BODY_LIMIT = 8 * 1024;
const PENDING_LIMIT = 200;
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_TIMEOUT = 10_000;
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

// The limit is part of the insert, so simultaneous requests cannot pass it.
const INSERT = `INSERT INTO signatures (submission_id, name, country, note, website, created_at)
SELECT ?, ?, ?, ?, ?, ?
WHERE (SELECT COUNT(*) FROM signatures WHERE status = 'pending') < ?
ON CONFLICT(submission_id) DO NOTHING`;

interface Statement {
	bind(...values: (string | number | null)[]): Statement;
	first(): Promise<Record<string, unknown> | null>;
	run(): Promise<{ meta: { changes: number } }>;
}

/** Bindings (wrangler.jsonc) and secrets. All optional: a fork may have none. */
export interface GuestbookEnv {
	GUESTBOOK_DB?: { prepare(sql: string): Statement };
	GUESTBOOK_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
	GUESTBOOK_EMAIL?: { send(message: { to: string; from: string; subject: string; text: string }): Promise<unknown> };
	TURNSTILE_SECRET?: string;
	GUESTBOOK_EMAIL_TO?: string;
	GUESTBOOK_EMAIL_FROM?: string;
}

const defaultDeps = {
	// Wrapped: Cloudflare's fetch throws when it is called as a method of another object.
	fetch: ((input, init) => fetch(input, init)) as typeof fetch,
	now: () => new Date(),
};

function answer(status: number, body: object): Response {
	return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

const saved = () => answer(201, { ok: true });
const badRequest = (status: number) => answer(status, { error: 'bad_request' });

/** Only the step and a known code: an error's message can quote what the visitor wrote. */
function logFailure(step: string, error?: unknown): void {
	const code = (error as { code?: unknown } | undefined)?.code;
	const detail = typeof code === 'string' && /^E_[A-Z_]+$/.test(code) ? ` (${code})` : '';
	console.error(`Guestbook: ${step} failed${detail}`);
}

function unavailable(step: string, error?: unknown): Response {
	logFailure(step, error);
	return answer(503, { error: 'unavailable' });
}

/** The body as a JSON object, or null. Counts the bytes that arrive, because Content-Length can be missing or false. */
async function readObject(request: Request): Promise<Record<string, unknown> | null> {
	const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
	if (type !== 'application/json' || !request.body) return null;

	const reader = request.body.getReader();
	const decoder = new TextDecoder('utf-8', { fatal: true });
	let size = 0;
	let text = '';
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > BODY_LIMIT) {
				await reader.cancel();
				return null;
			}
			text += decoder.decode(value, { stream: true });
		}
		const body: unknown = JSON.parse(text + decoder.decode());
		return typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

/** Throws if Turnstile cannot be reached or does not give a clear yes or no. */
async function isHuman(fetcher: typeof fetch, secret: string, token: string, ip: string | null): Promise<boolean> {
	const response = await fetcher(SITEVERIFY, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ secret, response: token, remoteip: ip ?? undefined }),
		signal: AbortSignal.timeout(TURNSTILE_TIMEOUT),
	});
	if (!response.ok) throw new Error('Turnstile answered with an error');
	const { success } = (await response.json()) as { success?: unknown };
	if (typeof success !== 'boolean') throw new Error('Turnstile gave no result');
	return success;
}

export async function handleGuestbook(
	request: Request,
	env: GuestbookEnv,
	ctx: { waitUntil(promise: Promise<unknown>): void },
	deps: { fetch: typeof fetch; now: () => Date } = defaultDeps,
): Promise<Response> {
	const db = env.GUESTBOOK_DB;
	if (!db) return answer(404, { error: 'unavailable' });

	if (request.method !== 'POST') return badRequest(405);
	if (request.headers.get('Origin') !== new URL(request.url).origin) return badRequest(403);

	const body = await readObject(request);
	if (!body) return badRequest(400);
	const { submissionId, token, contact_reason: trap } = body;
	if (typeof submissionId !== 'string' || !UUID.test(submissionId)) return badRequest(400);

	// The same answer as a real save, so a bot does not learn about the trap.
	if ((trap ?? '') !== '') return saved();

	const ip = request.headers.get('CF-Connecting-IP');
	if (env.GUESTBOOK_LIMIT) {
		try {
			const { success } = await env.GUESTBOOK_LIMIT.limit({ key: ip ?? 'unknown' });
			if (!success) return answer(429, { error: 'rate_limited' });
		} catch (error) {
			return unavailable('rate limit', error);
		}
	}

	const result = validateSignature(body);
	if (!result.ok) return answer(422, { error: 'invalid', fields: result.errors });
	const { value } = result;

	if (!env.TURNSTILE_SECRET) return unavailable('Turnstile secret');
	try {
		const human = typeof token === 'string' && token !== '' && (await isHuman(deps.fetch, env.TURNSTILE_SECRET, token, ip));
		if (!human) return answer(403, { error: 'challenge_failed' });
	} catch (error) {
		return unavailable('Turnstile', error);
	}

	const now = deps.now();
	const id = submissionId.toLowerCase();
	try {
		const { meta } = await db
			.prepare(INSERT)
			.bind(id, value.name, value.country, value.note, value.website, now.toISOString(), PENDING_LIMIT)
			.run();
		if (meta.changes === 0) {
			// Either a retry of a saved signature, which is a success without a second email, or the list is full.
			const existing = await db.prepare('SELECT id FROM signatures WHERE submission_id = ?').bind(id).first();
			return existing ? saved() : unavailable('pending limit');
		}
	} catch (error) {
		return unavailable('database', error);
	}

	ctx.waitUntil(sendNotice(env, value, now).catch((error) => logFailure('email', error)));
	return saved();
}
