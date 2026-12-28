import { expect, test } from './support/fixtures.mjs';

const REVIEW = '[a]pprove  [d]iscard  [s]kip  [q]uit: ';
const TAKE_DOWN = '[t]ake down  [s]kip  [q]uit: ';
const APPLY = 'Apply? [y/N]: ';
const pending = ['Ana', 'Beto', 'Carla'].map((name) => ({ name, status: 'pending' }));
const statuses = async (project) => Object.fromEntries((await project.query('SELECT name, status FROM signatures')).map(({ name, status }) => [name, status]));
const untouched = { Ana: 'pending', Beto: 'pending', Carla: 'pending' };

test('approves one, discards one and skips one, with a single rebuild', async ({ project }) => {
	await project.seed(pending);
	const command = project.guestbook();
	await command.see('Real database');
	await command.see('Ana');
	await command.answer(REVIEW, 'a');
	await command.see('Beto');
	await command.answer(REVIEW, 'd');
	await command.see('Carla');
	await command.answer(REVIEW, 's');
	await command.see('Approve 1, discard 1.');
	await command.answer(APPLY, 'y');
	const { code, output } = await command.finish();
	expect(output).toContain('Done. The site is rebuilding');
	expect(code).toBe(0);
	expect(await statuses(project)).toEqual({ Ana: 'approved', Carla: 'pending' });
	expect(project.cloud.rebuilds).toBe(1);
});

test('takes a published signature down', async ({ project }) => {
	await project.seed([{ name: 'Ana' }, { name: 'Beto' }, { name: 'Carla', status: 'pending' }]);
	const command = project.guestbook(['--published']);
	await command.see('Beto');
	await command.answer(TAKE_DOWN, 's');
	await command.see('Ana');
	await command.answer(TAKE_DOWN, 't');
	await command.answer(APPLY, 'y');
	expect((await command.finish()).code).toBe(0);
	expect(await statuses(project)).toEqual({ Beto: 'approved', Carla: 'pending' });
	expect(project.cloud.rebuilds).toBe(1);
});

for (const moment of ['while choosing', 'at the confirmation']) {
	test(`Ctrl+C ${moment} changes nothing`, async ({ project }) => {
		await project.seed(pending);
		const command = project.guestbook();
		await command.answer(REVIEW, 'a');
		if (moment === 'at the confirmation') {
			await command.answer(REVIEW, 'q');
			await command.see(APPLY);
		} else {
			await command.see(REVIEW);
		}
		command.ctrlC();
		expect((await command.finish()).output).toContain('Nothing changed.');
		expect(await statuses(project)).toEqual(untouched);
		expect(project.cloud.rebuilds).toBe(0);
	});
}

test('without a Cloudflare login it says how to log in', async ({ project }) => {
	await project.seed(pending);
	const { code, output } = await project.guestbook([], { E2E_SIGNED_OUT: '1' }).finish();
	expect(output).toContain('wrangler failed');
	expect(output).toContain('Log in with `npx wrangler login`.');
	expect(code).toBe(1);
	expect(project.cloud.rebuilds).toBe(0);
});

test('a failure halfway stops, says what was applied and still rebuilds', async ({ project }) => {
	await project.seed(pending);
	const command = project.guestbook([], { E2E_FAIL_SQL: 'WHERE id = 2 ' });
	for (let i = 0; i < 3; i++) await command.answer(REVIEW, 'a');
	await command.answer(APPLY, 'y');
	const { code, output } = await command.finish();
	expect(output).toContain('The connection was lost.');
	expect(output).toContain('1 of 3 changes applied.');
	expect(code).toBe(1);
	expect(await statuses(project)).toEqual({ ...untouched, Ana: 'approved' });
	expect(project.cloud.rebuilds).toBe(1);
});

test('a failed deploy hook keeps the change, and --rebuild asks again', async ({ project }) => {
	await project.seed([pending[0]]);
	project.cloud.hookUp = false;
	const command = project.guestbook();
	await command.answer(REVIEW, 'a');
	await command.answer(APPLY, 'y');
	const { code, output } = await command.finish();
	expect(output).toContain('npm run guestbook -- --rebuild');
	expect(code).toBe(1);
	expect(await statuses(project)).toEqual({ Ana: 'approved' });

	project.cloud.hookUp = true;
	expect((await project.guestbook(['--rebuild']).finish()).code).toBe(0);
	expect(project.cloud.rebuilds).toBe(2);
});
