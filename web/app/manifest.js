export default function manifest() {
  return {
    name: 'Date Season',
    short_name: 'Date Season',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFF8F3',
    theme_color: '#D9466F',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
