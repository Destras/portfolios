// Takes wrangler's place in the copy's node_modules, for `npm run guestbook`: `--remote` becomes `--local`.
import { spawn } from 'node:child_process';

const { E2E_WRANGLER: wrangler, E2E_SIGNED_OUT: signedOut, E2E_FAIL_SQL: failSql } = process.env;
const args = process.argv.slice(2);

if (failSql && args.at(-1).includes(failSql)) {
	console.log(JSON.stringify({ error: { text: 'The connection was lost.' } }));
	process.exit(1);
}

// Signed out, the real wrangler gets `--remote` and refuses by itself: the copy has no login.
const safe = signedOut ? args : args.map((arg) => (arg === '--remote' ? '--local' : arg));
const child = spawn(process.execPath, [wrangler, ...safe], { stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: '' } });
child.on('close', (code) => process.exit(code ?? 1));
