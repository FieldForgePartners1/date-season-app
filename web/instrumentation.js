// Next calls this for every server error nobody handled.
export async function onRequestError(err, request, context) {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')) return;
  try { await (await import('./lib/alerts.js')).alertServerError(err, request, context); } catch (e) { console.error('alert:', e?.name); }
}
