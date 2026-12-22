export default function sitemap() {
  const base = 'https://mallowdates.com';
  return ['', '/meet', '/pricing', '/privacy', '/terms'].map((p) => ({ url: base + p, changeFrequency: 'monthly' }));
}
