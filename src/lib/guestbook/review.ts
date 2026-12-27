import { countryName, isCountryCode } from './countries.ts';
import type { SignatureRow } from './d1.ts';
import { cleanText } from './rules.ts';

export type Action = 'approve' | 'discard' | 'takedown';
export type Kind = 'pending' | 'published';

export interface Decision {
	id: number;
	action: Action;
}

export interface Options {
	command: Kind | 'rebuild';
	local: boolean;
}

/** What the command needs from the outside: the terminal, wrangler and the deploy hook. */
export interface Deps {
	/** The line the owner typed, or null if they left (Ctrl+C, Ctrl+D or end of input). */
	ask: (question: string) => Promise<string | null>;
	print: (text: string) => void;
	/** Runs one SQL statement and gives wrangler's JSON output. */
	query: (sql: string) => Promise<string>;
	/** Asks for a rebuild. Gives the reason if it failed, or null. */
	rebuild: () => Promise<string | null>;
	/** True once the owner pressed Ctrl+C: no other change starts. */
	stopped: () => boolean;
}

export const USAGE = `Usage: npm run guestbook [-- options]

  (no options)   review the pending signatures
  --published    list the published ones, to take one down
  --rebuild      only ask for a rebuild of the site
  --local        use the local test database, and never rebuild

The -- before the options is required.`;

export function parseOptions(args: readonly string[]): Options | null {
	if (args.some((arg) => !['--published', '--rebuild', '--local'].includes(arg))) return null;
	const published = args.includes('--published');
	const rebuild = args.includes('--rebuild');
	if (published && rebuild) return null;
	return { command: rebuild ? 'rebuild' : published ? 'published' : 'pending', local: args.includes('--local') };
}

const PROMPTS: Record<Kind, string> = {
	pending: '     [a]pprove  [d]iscard  [s]kip  [q]uit: ',
	published: '     [t]ake down  [s]kip  [q]uit: ',
};

export function parseChoice(answer: string, kind: Kind): Action | 'skip' | 'quit' | null {
	if (answer === 's') return 'skip';
	if (answer === 'q') return 'quit';
	if (kind === 'published') return answer === 't' ? 'takedown' : null;
	return answer === 'a' ? 'approve' : answer === 'd' ? 'discard' : null;
}

/** Null is not an answer: it asks again, so a typo does not lose the review. */
export function parseConfirmation(answer: string): boolean | null {
	if (/^(y|yes)$/i.test(answer)) return true;
	return /^(n|no)?$/i.test(answer) ? false : null;
}

export function listSql(kind: Kind): string {
	const [status, order] = kind === 'pending' ? ['pending', 'ASC'] : ['approved', 'DESC'];
	return `SELECT id, name, country, note, website, created_at FROM signatures WHERE status = '${status}' ORDER BY created_at ${order}, id ${order}`;
}

export function actionSql({ id, action }: Decision): string {
	if (!Number.isSafeInteger(id) || id <= 0) throw new Error('A signature has an invalid id.');
	switch (action) {
		case 'approve':
			return `UPDATE signatures SET status = 'approved' WHERE id = ${id} AND status = 'pending' RETURNING id`;
		case 'discard':
			return `DELETE FROM signatures WHERE id = ${id} AND status = 'pending' RETURNING id`;
		case 'takedown':
			return `DELETE FROM signatures WHERE id = ${id} AND status = 'approved' RETURNING id`;
		default:
			throw new Error('Unknown action.');
	}
}

export function wranglerArgs(sql: string, local: boolean): string[] {
	return ['d1', 'execute', 'guestbook', local ? '--local' : '--remote', '--json', '--command', sql];
}

function parseJson(text: string): any {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

/** Explains a failed wrangler run from what it printed. */
export function wranglerFailure(stdout: string, stderr: string): Error {
	const error = parseJson(stdout)?.error;
	const notes = Array.isArray(error?.notes) ? error.notes.map((note: { text?: unknown } | null) => note?.text) : [];
	const plain = stderr.replace(/\u001b\[[\d;]*m/g, '');
	const reason = [typeof error === 'string' ? error : error?.text, ...notes].map(cleanText).filter(Boolean).join(' ') || cleanText(plain);
	if (!reason) return new Error('wrangler gave no readable answer. Is it installed? Try `npm install`.');

	let hint = '';
	if (/no such table/.test(reason)) hint = '\nCreate the table with `npx wrangler d1 migrations apply guestbook`, plus --local or --remote.';
	else if (/CLOUDFLARE_API_TOKEN|log ?in|authenticat/i.test(reason)) hint = '\nLog in with `npx wrangler login`.';
	return new Error(`wrangler failed: ${reason.slice(0, 300)}${hint}`);
}

export function parseRows(output: string): SignatureRow[] {
	const result = parseJson(output)?.[0];
	if (result?.success !== true || !Array.isArray(result.results)) throw wranglerFailure(output, '');
	return result.results;
}

/** Applies the decisions in order, until a failure or until `stopped` says so. `run` gives how many rows changed. */
export async function applyAll(
	decisions: readonly Decision[],
	run: (sql: string) => Promise<number>,
	stopped: () => boolean = () => false,
): Promise<{ applied: Decision[]; error: Error | null; failed?: Decision }> {
	const applied: Decision[] = [];
	for (const decision of decisions) {
		if (stopped()) break;
		try {
			if ((await run(actionSql(decision))) > 0) applied.push(decision);
		} catch (error) {
			return { applied, error: error as Error, failed: decision };
		}
	}
	return { applied, error: null };
}

export function needsRebuild(applied: readonly Decision[], local: boolean): boolean {
	return !local && applied.some(({ action }) => action !== 'discard');
}

export function summarize(decisions: readonly Decision[]): string {
	const labels: [Action, string][] = [['approve', 'approve'], ['discard', 'discard'], ['takedown', 'take down']];
	const text = labels
		.map(([action, label]) => ({ label, count: decisions.filter((decision) => decision.action === action).length }))
		.filter(({ count }) => count > 0)
		.map(({ label, count }) => `${label} ${count}`)
		.join(', ');
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Every field is cleaned: a row may not have come through the Worker. */
export function describeRow(row: SignatureRow, index: number, total: number): string {
	const code = cleanText(row.country);
	const country = isCountryCode(code) ? countryName(code, 'en') : code;
	const heading = [cleanText(row.name), country, cleanText(row.created_at).slice(0, 10)].filter(Boolean).join(' · ');
	const lines = [cleanText(row.note), cleanText(row.website)].filter(Boolean);
	return [`${index + 1}/${total}  ${heading}`, ...lines.map((line) => `     ${line}`)].join('\n');
}

/** Gives the reason if it failed, or null. The hook is a secret, and fetch errors can quote it: only their name is used. */
export async function requestRebuild(hook: string | undefined, fetcher: typeof fetch): Promise<string | null> {
	if (!hook) return 'GUESTBOOK_DEPLOY_HOOK is missing from .env';
	try {
		const response = await fetcher(hook, { method: 'POST', signal: AbortSignal.timeout(15_000) });
		return response.ok ? null : `the deploy hook answered HTTP ${response.status}`;
	} catch (error) {
		return `the request to the deploy hook failed (${(error as Error).name})`;
	}
}

async function rebuildSite({ print, rebuild }: Deps, partial = false): Promise<number> {
	const reason = await rebuild();
	if (reason) {
		print(`The site is not rebuilding: ${reason}.\nTo ask again: npm run guestbook -- --rebuild`);
		return 1;
	}
	print(partial ? 'The site is rebuilding with the changes that were applied.' : 'Done. The site is rebuilding, it takes a few minutes.');
	return 0;
}

/** The owner's decisions, up to the last signature or until they quit. Null if they left. */
async function askDecisions(rows: readonly SignatureRow[], kind: Kind, { ask, print }: Deps): Promise<Decision[] | null> {
	const decisions: Decision[] = [];
	for (const [index, row] of rows.entries()) {
		print(`\n${describeRow(row, index, rows.length)}`);
		let choice: ReturnType<typeof parseChoice> = null;
		while (!choice) {
			const answer = await ask(PROMPTS[kind]);
			if (answer === null) return null;
			choice = parseChoice(answer, kind);
		}
		if (choice === 'quit') break;
		if (choice !== 'skip') decisions.push({ id: row.id, action: choice });
	}
	return decisions;
}

async function confirm(decisions: readonly Decision[], { ask, print }: Deps): Promise<boolean> {
	print('');
	for (;;) {
		const answer = await ask(`${summarize(decisions)}. Apply? [y/N]: `);
		const confirmed = answer === null ? false : parseConfirmation(answer);
		if (confirmed !== null) return confirmed;
	}
}

/** Runs the command and gives its exit code. */
export async function runGuestbook({ command, local }: Options, deps: Deps): Promise<number> {
	const { print, query } = deps;
	if (command === 'rebuild') {
		if (!local) return rebuildSite(deps);
		print('Nothing to do: --local never rebuilds the site.');
		return 0;
	}

	print(local ? 'Local test database' : 'Real database');
	let rows: SignatureRow[];
	try {
		rows = parseRows(await query(listSql(command)));
	} catch (error) {
		print((error as Error).message);
		return 1;
	}
	if (rows.length === 0) {
		print(`Nothing ${command}.`);
		return 0;
	}
	print(`${rows.length} ${command}`);

	const decisions = await askDecisions(rows, command, deps);
	if (!decisions?.length || !(await confirm(decisions, deps))) {
		print('\nNothing changed.');
		return 0;
	}

	print('Applying…');
	const { applied, error, failed } = await applyAll(decisions, async (sql) => parseRows(await query(sql)).length, deps.stopped);
	const interrupted = deps.stopped();
	const rebuilds = needsRebuild(applied, local);
	const count = `${applied.length} of ${decisions.length} changes applied.`;
	if (failed) {
		const advice = !rebuilds && needsRebuild([failed], local) ? ' If it is no longer listed, run `npm run guestbook -- --rebuild`.' : '';
		print(`${error?.message}\nStopped: ${count} The one that failed may have been saved: run the command again to check.${advice}`);
	} else if (interrupted) {
		const rest = decisions.filter((decision) => !applied.includes(decision));
		print(`Stopped: ${count}\nApplied: ${summarize(applied) || 'nothing'}.\nNot applied: ${summarize(rest) || 'nothing'}.`);
	} else if (applied.length < decisions.length) {
		print(`${count} The rest had already changed.`);
	}

	const partial = Boolean(failed) || interrupted;
	let code = 0;
	if (rebuilds) code = await rebuildSite(deps, partial);
	else if (!partial && applied.length > 0) print(local ? 'Done. --local never rebuilds the site.' : 'Done.');
	return partial ? 1 : code;
}
