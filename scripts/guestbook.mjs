// `npm run guestbook`: connects the review in src/lib/guestbook/review.ts to the terminal, wrangler and the deploy hook.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseOptions, requestRebuild, runGuestbook, USAGE, wranglerArgs, wranglerFailure } from '../src/lib/guestbook/review.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));

/**
 * Runs wrangler with a list of arguments, never through a shell. `detached` puts it in its own process group,
 * so the terminal's Ctrl+C does not reach it. That is why this is `spawn`: `execFile` ignores the option.
 */
function runSql(sql, { local, detached }) {
	return new Promise((resolve, reject) => {
		const child = spawn(process.execPath, [wrangler, ...wranglerArgs(sql, local)], {
			cwd: root,
			detached,
			stdio: ['ignore', 'pipe', 'pipe'],
		});
		let stdout = '';
		let stderr = '';
		child.stdout.setEncoding('utf8').on('data', (text) => (stdout += text));
		child.stderr.setEncoding('utf8').on('data', (text) => (stderr += text));
		child.on('error', () => reject(wranglerFailure(stdout, stderr)));
		child.on('close', (code) => (code === 0 ? resolve(stdout) : reject(wranglerFailure(stdout, stderr))));
	});
}

/** Asks for lines. Piped lines can arrive before their question, so they wait in a queue. */
function createPrompt() {
	const lines = [];
	let closed = false;
	let answer = null;
	const terminal = createInterface({ input: process.stdin, output: process.stdout });

	const deliver = () => {
		if (!answer || (lines.length === 0 && !closed)) return;
		answer(lines.shift() ?? null);
		answer = null;
	};
	terminal.on('line', (line) => {
		lines.push(line);
		deliver();
	});
	terminal.on('SIGINT', interrupt);
	terminal.on('close', () => {
		closed = true;
		deliver();
	});

	return {
		ask: (question) =>
			new Promise((resolve) => {
				if (stopped) return resolve(null);
				answer = resolve;
				if (closed) process.stdout.write(question);
				else {
					terminal.setPrompt(question);
					terminal.prompt();
				}
				deliver();
			}),
		/** Ends the open question, if there is one, as if the owner had left. */
		cancel: () => {
			answer?.(null);
			answer = null;
		},
		close: () => terminal.close(),
	};
}

let prompt;
let stopped = false;

/**
 * Ctrl+C, from the terminal in raw mode (readline) or as a signal. It never ends the process once the questions
 * have started: they get "left" as an answer, and a change being saved finishes.
 */
function interrupt() {
	if (!prompt) {
		console.log('\nNothing changed.');
		process.exit(0);
	}
	stopped = true;
	prompt.cancel();
}

const options = parseOptions(process.argv.slice(2));
if (options) {
	if (options.command !== 'rebuild') process.on('SIGINT', interrupt);
	process.exitCode = await runGuestbook(options, {
		ask: (question) => (prompt ??= createPrompt()).ask(question),
		print: (text) => console.log(text),
		// The first query is the list, before any question: Ctrl+C may end that one.
		query: (sql) => runSql(sql, { local: options.local, detached: Boolean(prompt) }),
		rebuild: () => requestRebuild(process.env.GUESTBOOK_DEPLOY_HOOK, fetch),
		stopped: () => stopped,
	});
	prompt?.close();
} else {
	console.error(USAGE);
	process.exitCode = 1;
}
