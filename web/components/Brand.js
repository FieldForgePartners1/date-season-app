// The logo, top left on every page. (Mallow the mascot still appears in the hero and around the app.)
export default function Brand() {
  return (
    <a href="/" className="brand" aria-label="Mallow Dates home">
      <img src="/logo.webp?v=3" alt="Mallow Dates" width="429" height="240" className="brand-logo" />
    </a>
  );
}
