import { en } from '../../src/i18n/en.ts';
import { expect, test } from './support/fixtures.mjs';

const { fields, send, thanks, empty } = en.guestbook;

test('a signature is sent, approved, published, taken down and gone', async ({ project, page }) => {
	const url = `${await project.deploy()}/en/guestbook/`;
	const signature = page.locator('li[data-country]');

	/** Runs the review, then the deploy that it asked for, and visits the page again. */
	const review = async (args, question, choice, rebuilds) => {
		const command = project.guestbook(args);
		await command.answer(question, choice);
		await command.answer('Apply? [y/N]: ', 'y');
		expect((await command.finish()).code).toBe(0);
		expect(project.cloud.rebuilds).toBe(rebuilds);
		await project.deploy();
		await page.goto(url);
	};

	await page.goto(url);
	await expect(page.getByText(empty)).toBeVisible();
	await page.goto(`${url}sign/`);
	await page.getByLabel(fields.name).fill('Ana');
	await page.getByLabel(fields.note, { exact: true }).fill('Nice <b>work</b>');
	await page.getByLabel(fields.country).selectOption('AR');
	await page.getByLabel(fields.website).fill('example.com');
	await page.getByRole('button', { name: send }).click();
	await expect(page.getByText(thanks.message)).toBeVisible();

	await review([], '[q]uit: ', 'a', 1);
	await expect(signature).toHaveCount(1);
	await expect(signature).toContainText('Argentina');
	await expect(signature).toContainText('Nice <b>work</b>');
	await expect(signature.getByRole('link', { name: 'Ana' })).toHaveAttribute('href', 'https://example.com/');

	await review(['--published'], '[q]uit: ', 't', 2);
	await expect(page.getByText(empty)).toBeVisible();
	await expect(signature).toHaveCount(0);
});
