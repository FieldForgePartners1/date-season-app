import { SITE_URL } from '../lib/site.js';
import { INDEXED } from '../lib/seo.js';

export default function sitemap() {
  return INDEXED.map((p) => ({ url: SITE_URL + (p === '/' ? '' : p), changeFrequency: 'monthly' }));
}
