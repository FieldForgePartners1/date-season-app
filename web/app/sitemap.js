export default function sitemap() {
  const base = 'https://mallowdates.com';
  return ['', '/privacy', '/terms'].map((p) => ({ url: base + p, changeFrequency: 'monthly' }));
}
