import { SITE_URL } from '../lib/site.js';

export default function sitemap() {
  const base = SITE_URL;
  return ['', '/how-it-works', '/meet', '/the-legend', '/pricing', '/privacy', '/terms'].map((p) => ({ url: base + p, changeFrequency: 'monthly' }));
}
