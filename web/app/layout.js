import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/figtree';
import './globals.css';

export const metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'https://mallowdates.com'),
  title: 'Mallow Dates',
  description: 'A month of dates, planned for you from real places near you, on both your calendars.',
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/favicon.ico', sizes: 'any' }, { url: '/favicon-32.png', type: 'image/png', sizes: '32x32' }], apple: '/apple-touch-icon.png' },
  openGraph: { title: 'Mallow Dates', description: 'A month of dates, planned for you.', images: [{ url: '/og.png?v=3', width: 1200, height: 630 }] },
  robots: { index: false }, // private pilot
};
export const viewport = { themeColor: '#D9466F', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
