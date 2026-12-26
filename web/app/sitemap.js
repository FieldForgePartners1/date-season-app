export default function sitemap() {
  const base = 'https://mallowdates.com';
  return ['', '/meet', '/the-legend', '/pricing', '/privacy', '/terms'].map((p) => ({ url: base + p, changeFrequency: 'monthly' }));
}
