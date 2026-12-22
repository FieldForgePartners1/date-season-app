import '@fontsource-variable/fraunces/full.css';
import './globals.css';

export const metadata = {
  title: 'Date Season',
  description: 'A month of surprise dates, planned from real places near you and hidden behind clues.',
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
