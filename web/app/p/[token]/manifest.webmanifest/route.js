// One manifest per planner page, so "Add to Home Screen" brings the planner straight back here.
import { THEMES } from '@date-season/engine/themes';
import { byPlannerToken } from '../../../../lib/seasons.js';

export async function GET(_req, { params }) {
  const { token } = await params;
  const s = await byPlannerToken(token);
  if (!s) return new Response('Not found', { status: 404 });
  const p = THEMES[s.profile.theme]?.palette ?? {};
  return new Response(JSON.stringify({
    name: 'Mallow planner', short_name: 'Mallow',
    start_url: `/p/${token}`, scope: '/', display: 'standalone',
    background_color: p.bg ?? '#FFF8F3', theme_color: p.accent ?? '#D9466F',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  }), { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-store' } });
}
