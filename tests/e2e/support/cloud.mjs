// Stands in for every outside service: Turnstile's check, D1's HTTP API and the deploy hook.
import { createServer } from 'node:http';

async function readJson(request) {
	let text = '';
	for await (const chunk of request) text += chunk;
	return text ? JSON.parse(text) : null;
}

/** `query` runs SQL on the test's database. */
export async function startCloud({ readToken, query }) {
	const cloud = {
		/** False: Turnstile answers with an error. */
		turnstileUp: true,
		hookUp: true,
		/** Rebuilds asked for. */
		rebuilds: 0,
		/** Requests to a host nobody expected. Any entry fails the test. */
		escaped: [],
	};
	const server = createServer(async (request, response) => {
		const answer = (status, body) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
		try {
			const body = await readJson(request);
			if (request.url === '/escaped') {
				cloud.escaped.push(body.url);
				return answer(200, {});
			}
			if (request.url === '/turnstile') return cloud.turnstileUp ? answer(200, { success: body.response === 'e2e-token' }) : answer(500, {});
			if (request.url === '/deploy-hook') {
				cloud.rebuilds++;
				return answer(cloud.hookUp ? 200 : 500, {});
			}
			if (/^\/client\/v4\/accounts\/[^/]+\/d1\/database\/[^/]+\/query$/.test(request.url)) {
				if (request.headers.authorization !== `Bearer ${readToken}`) return answer(401, { success: false, errors: [{ code: 10000 }] });
				return answer(200, { success: true, errors: [], result: [{ success: true, results: await query(body.sql) }] });
			}
			answer(404, {});
		} catch (error) {
			answer(500, { success: false, errors: [], message: String(error) });
		}
	});
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	cloud.url = `http://127.0.0.1:${server.address().port}`;
	cloud.close = () => {
		server.closeAllConnections();
		return new Promise((resolve) => server.close(resolve));
	};
	return cloud;
}
