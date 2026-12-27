import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEmail, sendNotice } from './notify.ts';

const at = new Date('2026-12-27T14:03:00Z');
const value = { name: 'Ana', country: 'AR', note: 'Hola', website: 'https://example.com/' };

function mailbox() {
	const emails = [];
	return { emails, binding: { send: async (message) => void emails.push(message) } };
}

test('full email', () => {
	const { subject, text } = buildEmail(value, at);
	assert.equal(subject, 'Guestbook: Ana');
	assert.equal(text, 'Ana (Argentina) signed your guestbook:\n\nHola\n\nWebsite: https://example.com/\nSent: 2026-12-27 14:03 UTC\n\nTo review it, run: npm run guestbook\n');
});

test('leaves out what is missing', () => {
	const { text } = buildEmail({ name: 'Ana', country: null, note: 'Hola', website: null }, at);
	assert.match(text, /^Ana signed your guestbook:/);
	assert.doesNotMatch(text, /Website|\(/);
});

test('sends one plain-text email from and to the configured addresses', async () => {
	const { emails, binding } = mailbox();
	const env = { GUESTBOOK_EMAIL: binding, GUESTBOOK_EMAIL_TO: 'to@example.com', GUESTBOOK_EMAIL_FROM: 'from@example.com' };
	await sendNotice(env, value, at);
	assert.deepEqual(emails, [{ to: 'to@example.com', from: 'from@example.com', ...buildEmail(value, at) }]);
});

test('rejects, without sending, when any part of the configuration is missing', async () => {
	for (const missing of ['GUESTBOOK_EMAIL', 'GUESTBOOK_EMAIL_TO', 'GUESTBOOK_EMAIL_FROM']) {
		const { emails, binding } = mailbox();
		const env = { GUESTBOOK_EMAIL: binding, GUESTBOOK_EMAIL_TO: 'to@example.com', GUESTBOOK_EMAIL_FROM: 'from@example.com', [missing]: undefined };
		await assert.rejects(sendNotice(env, value, at), missing);
		assert.equal(emails.length, 0, missing);
	}
});
