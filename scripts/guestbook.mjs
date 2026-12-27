// `npm run guestbook`: connects the review in src/lib/guestbook/review.ts to the terminal, wrangler and the deploy hook.
import { execFile } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { parseOptions, requestRebuild, runGuestbook, USAGE, wranglerArgs, wranglerFailure } from '../src/lib/guestbook/review.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));

async function runSql(sql, local) {
	try {
		const { stdout } = await promisify(execFile)(process.execPath, [wrangler, ...wranglerArgs(sql, local)], {
			cwd: root,
			// The default of 1 MB is too small for a long list.
			maxBuffer: 64 * 1024 * 1024,
		});
		return stdout;
	} catch (error) {
		throw wranglerFailure(error.stdout ?? '', error.stderr ?? '');
	}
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
	terminal.on('SIGINT', () => {
		// Leaving cancels everything, also lines typed ahead.
		lines.length = 0;
		terminal.close();
	});
	terminal.on('close', () => {
		closed = true;
		deliver();
	});

	return {
		ask: (question) =>
			new Promise((resolve) => {
				answer = resolve;
				if (closed) process.stdout.write(question);
				else {
					terminal.setPrompt(question);
					terminal.prompt();
				}
				deliver();
			}),
		close: () => terminal.close(),
	};
}

/** Ctrl+C while the list loads. Once the prompt is open, the prompt handles it. */
function leave() {
	console.log('\nNothing changed.');
	process.exit(0);
}

const options = parseOptions(process.argv.slice(2));
if (options) {
	let prompt;
	if (options.command !== 'rebuild') process.once('SIGINT', leave);
	process.exitCode = await runGuestbook(options, {
		ask: (question) => {
			process.off('SIGINT', leave);
			prompt ??= createPrompt();
			return prompt.ask(question);
		},
		print: (text) => console.log(text),
		query: (sql) => runSql(sql, options.local),
		rebuild: () => requestRebuild(process.env.GUESTBOOK_DEPLOY_HOOK, fetch),
	});
	prompt?.close();
} else {
	console.error(USAGE);
	process.exitCode = 1;
}
