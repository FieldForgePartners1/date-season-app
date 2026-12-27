import Link from 'next/link';
import { CONTACT_EMAIL } from '../lib/site.js';

// One footer for every public page: where to read how data is handled, and how to reach a person.
export default function SiteFooter() {
  return (
    <footer className="foot small muted">
      <span>Mallow · private pilot · free, no card</span>
      <nav aria-label="Footer" className="foot-links">
        <Link href="/how-it-works">How It Works</Link>
        <Link href="/the-legend">The Legend of Mallow</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Pilot terms</Link>
        <Link href="/login">Sign in</Link>
        <a href={`mailto:${CONTACT_EMAIL}`}>Contact &amp; feedback</a>
      </nav>
    </footer>
  );
}
