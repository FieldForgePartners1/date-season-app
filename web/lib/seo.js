// What search engines and link previews are told about each public page, in one place.
import { SITE_URL, CONTACT_EMAIL } from './site.js';

const SHARE = { url: '/og.png?v=4', width: 1200, height: 630, alt: 'Mallow' };

// The pages people should be able to find. The sitemap lists exactly these, and each one calls publicPage().
// Everything else inherits "noindex" from app/layout.js.
export const INDEXED = ['/', '/how-it-works', '/meet', '/the-legend', '/pricing', '/privacy', '/terms'];

// `title` is the browser tab and search title; `share` is the shorter one on a link preview.
export const publicPage = ({ path, title, description, share = title, image = SHARE, type = 'website' }) => ({
  title, description,
  robots: { index: true, follow: true },
  alternates: { canonical: path }, // resolved against metadataBase in app/layout.js
  openGraph: { title: share, description, url: path, siteName: 'Mallow', locale: 'en_US', type, images: [image] },
  twitter: { card: 'summary_large_image', title: share, description, images: [image.url] },
});

// Structured data. Only facts that are on the site: no ratings, no prices (nothing is on sale during the pilot).
const ORG = `${SITE_URL}/#organization`;
export const siteGraph = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': ORG, name: 'Mallow', url: `${SITE_URL}/`, logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 }, email: CONTACT_EMAIL, description: 'Mallow plans dates from real places near you and hides each one behind a clue. For partners, friends and family.' },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'Mallow', url: `${SITE_URL}/`, inLanguage: 'en-US', publisher: { '@id': ORG } },
  ],
});
export const crumbs = (path, name) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Mallow', item: `${SITE_URL}/` }, { '@type': 'ListItem', position: 2, name, item: SITE_URL + path }],
});
