export default function manifest() {
  return {
    name: 'Mallow',
    short_name: 'Mallow',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFF8F3',
    theme_color: '#D9466F',
    icons: [
      { src: '/icon-192.png?v=4', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png?v=4', sizes: '512x512', type: 'image/png' },
    ],
  };
}
