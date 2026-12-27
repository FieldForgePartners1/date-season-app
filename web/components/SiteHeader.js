// The header of every page that explains Mallow: logo, the two story pages in the middle, Mallow to sign in.
// No "Plan a date" here: each page's own button already asks for that, and two asks in one view compete.
// Forms (/start, /meet, sign-in) keep a bare logo, so nothing leads away from them.
import Link from 'next/link';
import Brand from './Brand';
import SignInMallow from './SignInMallow';

export default function SiteHeader({ here, signedIn, children }) {
  const page = (href, name) => <Link href={href} aria-current={here === href ? 'page' : undefined}>{name}</Link>;
  return (
    <header className="topbar site-top">
      <Brand />
      <nav className="site-nav" aria-label="About Mallow">
        {page('/how-it-works', 'How It Works')}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" /></svg>
        {page('/the-legend', 'The Legend of Mallow')}
      </nav>
      <div className="topbar-right">{children}<SignInMallow signedIn={signedIn} /></div>
    </header>
  );
}
