export interface SignatureRow {
	id: number;
	name: string;
	country: string | null;
	note: string;
	website: string | null;
	created_at: string;
}

const SQL = "SELECT id, name, country, note, website, created_at FROM signatures WHERE status = 'approved'";
const WAITS = [1000, 3000];
const TIMEOUT = 10_000;

export async function fetchApproved(
	config: { accountId: string; databaseId: string; readToken: string },
	deps: { fetch: typeof fetch; wait: (ms: number) => Promise<void> },
): Promise<SignatureRow[]> {
	const url = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/d1/database/${config.databaseId}/query`;

	for (let attempt = 0; ; attempt++) {
		// Only safe facts about a failed try: never message text, the URL or a configured value.
		let status: number | undefined;
		let codes: number[] = [];
		let errorName: string | undefined;
		try {
			const response = await deps.fetch(url, {
				method: 'POST',
				headers: { Authorization: `Bearer ${config.readToken}`, 'Content-Type': 'application/json' },
				body: JSON.stringify({ sql: SQL }),
				signal: AbortSignal.timeout(TIMEOUT),
			});
			status = response.status;
			const body = await response.json();
			const result = body.result?.[0];
			if (response.ok && body.success && result?.success && Array.isArray(result.results)) return result.results;
			if (Array.isArray(body.errors)) {
				codes = body.errors.map((error: { code?: unknown } | null) => error?.code).filter(Number.isInteger);
			}
		} catch (error) {
			// Only the name: the message can quote the request headers, token included.
			errorName = (error as Error).name;
		}

		const facts = [
			status === undefined ? undefined : `HTTP ${status}`,
			codes.length > 0 ? `code ${codes.join(', ')}` : undefined,
			errorName,
		];
		const reason = facts.filter(Boolean).join(', ');

		if (status === 401 || status === 403) {
			throw new Error(`D1 rejected GUESTBOOK_READ_TOKEN (${reason}).`);
		}
		if (attempt === WAITS.length) {
			throw new Error(`D1 read failed after ${attempt + 1} tries (last: ${reason}).`);
		}
		await deps.wait(WAITS[attempt]);
	}
}
