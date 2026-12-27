// The header of every page that explains Mallow: logo, the two story pages in the middle, and what this page
// offers on the right. Forms (/start, /meet, sign-in) keep a bare logo, so nothing leads away from them.
import Link from 'next/link';
import Brand from './Brand';

const PAGES = [['/how-it-works', 'How It Works'], ['/the-legend', 'The Legend of Mallow']];

export default function SiteHeader({ here, children }) {
  return (
    <header className="topbar site-top">
      <Brand />
      <nav className="site-nav" aria-label="About Mallow">
        {PAGES.map(([href, name]) => <Link key={href} href={href} aria-current={here === href ? 'page' : undefined}>{name}</Link>)}
      </nav>
      <div className="topbar-right">{children}</div>
    </header>
  );
}
