import Link from 'next/link';

// One footer for every public page: where to read how data is handled, and how to reach a person.
export default function SiteFooter() {
  return (
    <footer className="foot small muted">
      <span>Mallow · private pilot · free, no card</span>
      <nav aria-label="Footer" className="foot-links">
        <Link href="/the-legend">The Legend of Mallow</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Pilot terms</Link>
        <a href="mailto:toast@mallowdates.com">Contact &amp; feedback</a>
      </nav>
    </footer>
  );
}
