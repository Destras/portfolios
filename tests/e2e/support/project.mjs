// A temporary copy of the working tree, with made-up keys and its own database. Nothing in it can reach production.
import { execFile, execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { startCloud } from './cloud.mjs';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../../..', import.meta.url));
const support = fileURLToPath(new URL('.', import.meta.url));
const wrangler = join(root, 'node_modules/wrangler/bin/wrangler.js');
const astro = join(root, 'node_modules/.bin/astro');
const READ_TOKEN = 'e2e-read-token';

export const FAKE_DATABASE_ID = '00000000-0000-0000-0000-000000000000';

/** The Worker, with its outgoing requests sent to the test's cloud. */
const workerSource = (cloudUrl) => `const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
	const url = input instanceof Request ? input.url : String(input);
	if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') return realFetch('${cloudUrl}/turnstile', init);
	await realFetch('${cloudUrl}/escaped', { method: 'POST', body: JSON.stringify({ url }) });
	throw new Error('Blocked by the tests');
}) as typeof fetch;
export { default } from './worker.ts';
`;

function copyWorkingTree(target) {
	const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8' }).split('\0');
	for (const file of new Set(files)) {
		// Keys are left out even if they are ever tracked by mistake. In a git worktree, node_modules can be a link that git lists.
		if (!file || file === 'node_modules' || /^(\.env|\.dev\.vars)/.test(file) || !existsSync(join(root, file))) continue;
		mkdirSync(dirname(join(target, file)), { recursive: true });
		cpSync(join(root, file), join(target, file));
	}
}

/** Links to the installed packages, except wrangler. Astro's and Vite's caches (dot folders) stay out. */
function linkPackages(target) {
	const modules = join(target, 'node_modules');
	mkdirSync(join(modules, 'wrangler/bin'), { recursive: true });
	for (const name of readdirSync(join(root, 'node_modules'))) {
		if (name === 'wrangler' || (name.startsWith('.') && name !== '.bin')) continue;
		symlinkSync(join(root, 'node_modules', name), join(modules, name));
	}
	writeFileSync(join(modules, 'wrangler/package.json'), '{ "type": "module" }');
	cpSync(join(support, 'wrangler.mjs'), join(modules, 'wrangler/bin/wrangler.js'));
}

function freePort() {
	return new Promise((resolve, reject) => {
		const server = createServer();
		server.on('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const { port } = server.address();
			server.close(() => resolve(port));
		});
	});
}

function killGroup(child, signal) {
	try {
		process.kill(-child.pid, signal);
	} catch {
		// Already gone.
	}
}

const sqlText = (value) => (value === null ? 'NULL' : `'${String(value).replaceAll("'", "''")}'`);

export async function createProject() {
	const base = realpathSync(mkdtempSync(join(tmpdir(), 'guestbook-e2e-')));
	const site = join(base, 'site');
	const home = join(base, 'home');
	mkdirSync(site);
	mkdirSync(home);

	// Written out, not inherited: a Cloudflare token in the owner's shell must not get here.
	const env = {
		PATH: process.env.PATH,
		TMPDIR: base,
		HOME: home,
		XDG_CONFIG_HOME: home,
		CI: '1',
		NO_COLOR: '1',
		ASTRO_TELEMETRY_DISABLED: '1',
		WRANGLER_SEND_METRICS: 'false',
		npm_config_update_notifier: 'false',
	};
	const children = new Set();
	let log = '';
	let server = null;
	let port = 0;

	const callWrangler = async (...args) => (await run(process.execPath, [wrangler, ...args], { cwd: site, env })).stdout;
	const query = async (sql) => JSON.parse(await callWrangler('d1', 'execute', 'guestbook', '--local', '--json', '--command', sql))[0].results;

	const cloud = await startCloud({ readToken: READ_TOKEN, query });
	const offlineEnv = { ...env, E2E_CLOUD: cloud.url, E2E_WRANGLER: wrangler, NODE_OPTIONS: `--import=${new URL('offline.mjs', import.meta.url)}` };

	const start = (command, args, options) => {
		const child = spawn(command, args, { cwd: site, detached: true, ...options });
		children.add(child);
		child.closed = new Promise((resolve) => child.on('close', (code) => {
			children.delete(child);
			resolve(code);
		}));
		return child;
	};

	const project = {
		site,
		env,
		cloud,
		query,
		callWrangler,
		log: () => log,

		/** Adds signatures straight to the database, numbered from 1 in order. */
		async seed(rows) {
			const values = rows.map(({ name, note = `Note from ${name}`, country = null, website = null, status = 'approved' }, index) =>
				`(${[`seed-${index}`, name, country, note, website, status, `2026-11-${String(index + 1).padStart(2, '0')}T12:00:00.000Z`].map(sqlText).join(', ')})`);
			await query(`INSERT INTO signatures (submission_id, name, country, note, website, status, created_at) VALUES ${values.join(', ')}`);
		},

		/**
		 * Builds the site and serves it, always at the same address: what Cloudflare does after the deploy hook.
		 * The server starts again each time, because a running `wrangler dev` sometimes misses a new build.
		 */
		async deploy() {
			await project.build();
			if (server) {
				killGroup(server, 'SIGTERM');
				await server.closed;
			}
			return project.serve();
		},

		async build() {
			const { stdout, stderr } = await run(astro, ['build'], { cwd: site, env: offlineEnv }).catch((error) => {
				throw new Error(`The build failed:\n${error.stdout}\n${error.stderr}`);
			});
			log += stdout + stderr;
		},

		/** Starts the Worker and gives its address. */
		async serve() {
			port ||= await freePort();
			const inspector = await freePort();
			const child = start(process.execPath, [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', port, '--inspector-port', inspector].map(String), { env, stdio: ['ignore', 'pipe', 'pipe'] });
			server = child;
			let running = true;
			child.closed.then(() => (running = false));
			for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (text) => (log += text));
			const url = `http://127.0.0.1:${port}`;
			for (const limit = Date.now() + 30_000; Date.now() < limit && running; ) {
				if (await fetch(`${url}/es/`).then((response) => response.ok, () => false)) return url;
				await new Promise((resolve) => setTimeout(resolve, 200));
			}
			throw new Error(`wrangler dev did not start:\n${log}`);
		},

		/** Subjects of the emails the Worker sent. */
		emails: () => [...log.matchAll(/^Subject: (.*)$/gm)].map(([, subject]) => subject),

		/** Runs `npm run guestbook` as the owner does. */
		guestbook(args = [], extraEnv = {}) {
			const child = start('npm', ['run', '--silent', 'guestbook', '--', ...args], { env: { ...offlineEnv, ...extraEnv }, stdio: 'pipe' });
			let output = '';
			let read = 0;
			for (const stream of [child.stdout, child.stderr]) {
				stream.setEncoding('utf8').on('data', (text) => {
					output += text;
					log += text;
				});
			}
			/** Waits for a text that comes after the last one found. */
			const see = async (text) => {
				for (const limit = Date.now() + 20_000; Date.now() < limit; ) {
					const at = output.indexOf(text, read);
					if (at >= 0) {
						read = at + text.length;
						return;
					}
					await new Promise((resolve) => setTimeout(resolve, 25));
				}
				throw new Error(`The command never said "${text}". It said:\n${output}`);
			};
			return {
				see,
				/** Waits for a question and types the answer. */
				async answer(question, reply) {
					await see(question);
					child.stdin.write(`${reply}\n`);
				},
				ctrlC: () => killGroup(child, 'SIGINT'),
				/** The exit code and everything it printed. */
				finish: async () => ({ code: await child.closed, output }),
			};
		},

		async remove() {
			const open = [...children];
			for (const child of open) killGroup(child, 'SIGTERM');
			const timer = setTimeout(() => open.forEach((child) => killGroup(child, 'SIGKILL')), 5000);
			await Promise.all(open.map((child) => child.closed));
			clearTimeout(timer);
			await cloud.close();
			rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
		},
	};

	try {
		copyWorkingTree(site);
		linkPackages(site);
		writeFileSync(join(site, 'src/e2e-worker.ts'), workerSource(cloud.url));
		const config = readFileSync(join(site, 'wrangler.jsonc'), 'utf8')
			.replace(/"database_id": "[^"]*"/, `"database_id": "${FAKE_DATABASE_ID}"`)
			.replace('./src/worker.ts', './src/e2e-worker.ts');
		if (!config.includes(FAKE_DATABASE_ID) || !config.includes('e2e-worker.ts')) throw new Error('wrangler.jsonc changed: the tests cannot isolate it.');
		writeFileSync(join(site, 'wrangler.jsonc'), config);
		writeFileSync(join(site, '.dev.vars'), 'TURNSTILE_SECRET=e2e\nGUESTBOOK_EMAIL_TO=owner@example.com\nGUESTBOOK_EMAIL_FROM=guestbook@example.com\n');
		writeFileSync(
			join(site, '.env'),
			`GUESTBOOK_ACCOUNT_ID=e2e\nGUESTBOOK_DATABASE_ID=${FAKE_DATABASE_ID}\nGUESTBOOK_READ_TOKEN=${READ_TOKEN}\nPUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000BB\nGUESTBOOK_DEPLOY_HOOK=${cloud.url}/deploy-hook\n`,
		);
		await callWrangler('d1', 'migrations', 'apply', 'guestbook', '--local');
	} catch (error) {
		await project.remove();
		throw error;
	}
	return project;
}
