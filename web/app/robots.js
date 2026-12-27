import { SITE_URL } from '../lib/site.js';

// Private pages are kept out of search by "noindex" (app/layout.js and next.config.mjs), not here. A crawler that is
// blocked from a page never sees its noindex, so a blocked link that leaks can still be listed. Paths here also match
// by prefix: "/me" once hid "/meet" from Google.
export default function robots() {
  return { rules: [{ userAgent: '*', allow: '/', disallow: '/api/' }], sitemap: `${SITE_URL}/sitemap.xml` };
}
