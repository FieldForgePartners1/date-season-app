import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/figtree';
import './globals.css';

export const metadata = {
  title: 'Mallow',
  description: 'A month of dates, planned for you from real places near you, on both your calendars.',
  manifest: '/manifest.webmanifest',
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
