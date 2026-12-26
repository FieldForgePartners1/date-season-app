import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/figtree';
import './globals.css';
import './design-laws.css';
import { SITE_URL } from '../lib/site.js';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Mallow',
  description: 'Dates planned from real places near you, hidden behind a clue. One date or a month at a time.',
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/favicon.ico?v=4', sizes: 'any' }, { url: '/favicon-32.png?v=4', type: 'image/png', sizes: '32x32' }], apple: '/apple-touch-icon.png?v=4' },
  openGraph: { title: 'Mallow', description: 'Dates, planned for you. One night or a whole month.', images: [{ url: '/og.png?v=4', width: 1200, height: 630, alt: 'Mallow' }] },
  // Only the marketing pages are indexable (they opt in); private plan pages also send X-Robots-Tag.
  robots: { index: false, follow: false },
};
export const viewport = { themeColor: '#D9466F', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><a className="skip-link" href="#main">Skip to content</a>{children}</body>
    </html>
  );
}
