import { SITE_URL } from '../lib/site.js';

// Marketing pages can be found; anything behind a private link (plans, partner pages, photos) can't.
export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: ['/$', '/privacy', '/terms'], disallow: ['/p/', '/s/', '/m/', '/me', '/start', '/login', '/auth/', '/cal/', '/team', '/api/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
