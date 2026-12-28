// Preloaded in the build and in `npm run guestbook`: `fetch` reaches the test's cloud and nothing else.
const cloud = process.env.E2E_CLOUD;
if (!cloud) throw new Error('E2E_CLOUD is missing');
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
	const url = new URL(input instanceof Request ? input.url : input);
	if (url.origin === cloud) return realFetch(input, init);
	if (url.origin === 'https://api.cloudflare.com') return realFetch(cloud + url.pathname, init);
	await realFetch(`${cloud}/escaped`, { method: 'POST', body: JSON.stringify({ url: url.href }) });
	throw new Error(`Blocked by the tests: ${url.origin}`);
};
