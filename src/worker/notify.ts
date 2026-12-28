import { countryName } from '../lib/guestbook/countries.ts';
import type { SignatureValue } from '../lib/guestbook/rules.ts';
import type { GuestbookEnv } from './guestbook.ts';

/** The value must come from validateSignature(): it leaves no line breaks, so a name cannot add email headers. */
export function buildEmail(value: SignatureValue, sentAt: Date): { subject: string; text: string } {
	const signer = value.country ? `${value.name} (${countryName(value.country, 'en')})` : value.name;
	const iso = sentAt.toISOString();
	const details = [
		...(value.website ? [`Website: ${value.website}`] : []),
		`Sent: ${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`,
	];
	return {
		subject: `Guestbook: ${value.name}`,
		text: `${signer} signed your guestbook:\n\n${value.note}\n\n${details.join('\n')}\n\nTo review it, run: npm run guestbook\n`,
	};
}

/** Rejects if the email is not configured or cannot be sent. */
export async function sendNotice(env: GuestbookEnv, value: SignatureValue, sentAt: Date): Promise<void> {
	const { GUESTBOOK_EMAIL: binding, GUESTBOOK_EMAIL_TO: to, GUESTBOOK_EMAIL_FROM: from } = env;
	if (!binding || !to || !from) throw new Error('The guestbook email is not configured');
	await binding.send({ to, from, ...buildEmail(value, sentAt) });
}
