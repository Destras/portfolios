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
		let status: number | undefined;
		try {
			const response = await deps.fetch(url, {
				method: 'POST',
				headers: { Authorization: `Bearer ${config.readToken}`, 'Content-Type': 'application/json' },
				body: JSON.stringify({ sql: SQL }),
				signal: AbortSignal.timeout(TIMEOUT),
			});
			status = response.status;
			if (response.ok) {
				const body = await response.json();
				const result = body.result?.[0];
				if (body.success && result?.success && Array.isArray(result.results)) return result.results;
			}
		} catch {
			// The error is dropped on purpose: its text can quote the request headers, token included.
		}

		if (status === 401 || status === 403) {
			throw new Error(`D1 rejected GUESTBOOK_READ_TOKEN (HTTP ${status}).`);
		}
		if (attempt === WAITS.length) {
			const last = status === undefined ? 'no answer' : `HTTP ${status}`;
			throw new Error(`D1 read failed after ${attempt + 1} tries (last: ${last}).`);
		}
		await deps.wait(WAITS[attempt]);
	}
}
