import { es } from '../../src/i18n/es.ts';
import { en } from '../../src/i18n/en.ts';
import { expect, test } from './support/fixtures.mjs';

const { fields, errors, send, sign: signPage, thanks, cta } = es.guestbook;
const rows = (page) => page.locator('li[data-country]:visible');

async function openSite(project, page, path) {
	await page.goto((await project.deploy()) + path);
}

test('filters by country and keeps the filter in the other language', async ({ project, page }) => {
	await project.seed([{ name: 'Ana', country: 'AR' }, { name: 'Eva', country: 'ES' }, { name: 'Nadie' }, { name: 'Beto', country: 'AR' }, { name: 'Oculta', status: 'pending' }]);
	await openSite(project, page, '/es/guestbook/');
	await expect(rows(page)).toHaveCount(4);

	await page.getByLabel(es.guestbook.filter.label).selectOption({ label: 'Argentina (2)' });
	await expect(rows(page)).toContainText(['Beto', 'Ana']);
	await expect(page).toHaveURL(/\?country=ar$/);

	await page.locator('[data-lang-link]').first().click();
	await expect(page).toHaveURL(/\/en\/guestbook\/\?country=ar$/);
	await expect(page.getByLabel(en.guestbook.filter.label)).toHaveValue('ar');
	await expect(rows(page)).toContainText(['Beto', 'Ana']);

	await page.getByLabel(en.guestbook.filter.label).selectOption('all');
	await expect(rows(page)).toHaveCount(4);
});

for (const [device, use] of Object.entries({
	desktop: { viewport: { width: 1280, height: 800 } },
	phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
})) {
	test.describe(device, () => {
		test.use(use);

		test('signs from the home page, fixing mistakes on the way', async ({ project, page }) => {
			await openSite(project, page, '/es/');
			await page.locator('footer').getByRole('link', { name: es.guestbook.title }).click();
			await expect(page.getByText(es.guestbook.empty)).toBeVisible();
			await page.getByRole('link', { name: cta }).click();
			await expect(page).toHaveURL(/\/es\/guestbook\/sign\/$/);

			await page.getByLabel(fields.website).fill('not a site');
			await page.getByRole('button', { name: send }).click();
			await expect(page.getByText(errors.nameRequired)).toBeVisible();
			await expect(page.getByText(errors.noteRequired)).toBeVisible();
			await expect(page.getByText(errors.websiteInvalid)).toBeVisible();
			await expect(page.getByLabel(fields.name)).toBeFocused();
			expect(await project.query('SELECT id FROM signatures')).toEqual([]);

			await page.getByLabel(fields.name).fill('Ana');
			await page.getByLabel(fields.note, { exact: true }).fill("Hola, it's <b>me</b> 👋");
			await page.getByLabel(fields.country).selectOption('AR');
			await page.getByLabel(fields.website).fill('example.com');
			await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0);
			await page.getByRole('button', { name: send }).click();

			const thanksTitle = page.getByRole('heading', { name: thanks.title });
			await expect(thanksTitle).toBeVisible();
			await expect(thanksTitle).toBeInViewport({ ratio: 1 });
			await expect(page.getByText(thanks.message)).toBeVisible();
			await expect(page.getByRole('heading', { name: signPage.title })).toHaveCount(0);
			await expect(page.getByRole('link', { name: signPage.back })).toHaveCount(0);
			await expect(page.locator('guestbook-form form')).toHaveCount(0);
			// Focused, which is what makes it spoken.
			await expect(page.getByRole('group', { name: `${thanks.title} ${thanks.message}` })).toBeFocused();

			// The same address: a reload brings back an empty form.
			await page.reload();
			await expect(page.getByRole('heading', { name: signPage.title })).toBeVisible();
			await expect(page.getByLabel(fields.name)).toHaveValue('');
			await expect(page.getByLabel(fields.note, { exact: true })).toHaveValue('');
			await expect(thanksTitle).toBeHidden();

			await page.getByLabel(fields.name).fill('Ana');
			await page.getByLabel(fields.note, { exact: true }).fill('Another note');
			await page.getByRole('button', { name: send }).click();
			await page.getByRole('link', { name: thanks.back }).click();
			await expect(page).toHaveURL(/\/es\/guestbook\/$/);
			// Not public until the owner approves it.
			await expect(page.getByText(es.guestbook.empty)).toBeVisible();

			expect(await project.query('SELECT name, country, note, website, status FROM signatures ORDER BY created_at')).toEqual([
				{ name: 'Ana', country: 'AR', note: "Hola, it's <b>me</b> 👋", website: 'https://example.com/', status: 'pending' },
				{ name: 'Ana', country: null, note: 'Another note', website: null, status: 'pending' },
			]);
			await expect.poll(project.emails).toEqual(['Guestbook: Ana', 'Guestbook: Ana']);
		});
	});
}

async function sign(page) {
	await page.getByLabel(fields.name).fill('Ana');
	await page.getByLabel(fields.note, { exact: true }).fill('Hola');
	await page.getByRole('button', { name: send }).click();
}

async function retry(project, page) {
	await expect(page.getByRole('alert')).toHaveText(errors.failed);
	await expect(page.getByLabel(fields.note, { exact: true })).toHaveValue('Hola');
	project.cloud.turnstileUp = true;
	await page.getByRole('button', { name: send }).click();
	await expect(page.getByText(thanks.message)).toBeVisible();
	expect(await project.query('SELECT name, status FROM signatures')).toEqual([{ name: 'Ana', status: 'pending' }]);
	await expect.poll(project.emails).toEqual(['Guestbook: Ana']);
}

test('signs while Turnstile is down, keeps the note and retries', async ({ project, page }) => {
	await openSite(project, page, '/es/guestbook/sign/');
	project.cloud.turnstileUp = false;
	await sign(page);
	await expect(page.getByRole('alert')).toHaveText(errors.failed);
	expect(await project.query('SELECT id FROM signatures')).toEqual([]);
	await retry(project, page);
});

test('a retry after losing the answer leaves one signature', async ({ project, page }) => {
	await openSite(project, page, '/es/guestbook/sign/');
	await page.route('**/api/guestbook', async (route) => {
		// Saved by the Worker, but the visitor never hears back.
		expect((await route.fetch()).status()).toBe(201);
		await route.abort();
	}, { times: 1 });
	await sign(page);
	await retry(project, page);
});
