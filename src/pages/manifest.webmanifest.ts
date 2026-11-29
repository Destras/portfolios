import type { APIRoute } from 'astro';
import { site } from '../data/site';

/** Web app manifest built from `site` (docs: endpoints, "Static File Endpoints"). */
export const GET: APIRoute = () =>
	new Response(
		JSON.stringify({
			name: site.name,
			theme_color: site.themeColor,
			icons: [
				{ src: '/icon-192.png', type: 'image/png', sizes: '192x192' },
				{ src: '/icon-512.png', type: 'image/png', sizes: '512x512' },
			],
		}),
		{ headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } },
	);
