// The logo, top left on every page. (Mallow the mascot still appears in the hero and around the app.)
export default function Brand() {
  return (
    <a href="/" className="brand" aria-label="Mallow home">
      <img src="/logo.webp?v=4" alt="Mallow" width="752" height="240" className="brand-logo" />
    </a>
  );
}
