import { publicPage, crumbs } from '../../lib/seo.js';
import JsonLd from '../../components/JsonLd';
import Brand from '../../components/Brand';
import SiteFooter from '../../components/SiteFooter';
import MeetStart from './MeetStart';
import LegendTeaser from '../../components/LegendTeaser';
import { PullQuote } from '../../components/QuoteCarousel';
import { quoteBy } from '../../data/testimonials';

export const metadata = publicPage({
  path: '/meet', title: 'Pick a spot for us · Mallow',
  description: 'Tell Mallow when, and it picks where to meet. Suggest it as your own idea, or send a link and choose together. Free during the pilot, no account.',
});

export default function MeetPage() {
  return (
    <main className="wrap stack meet" id="main">
      <JsonLd data={crumbs('/meet', 'Pick a spot for us')} />
      <header className="topbar"><Brand /></header>
      <div className="stack" style={{ gap: 6 }}>
        <p className="eyebrow accent" style={{ margin: 0 }}>Pick a spot for us</p>
        <h1 style={{ margin: 0 }}>You pick the time. Mallow picks the place.</h1>
        <p className="muted" style={{ margin: 0 }}>One real place, open when you’ll be there. Free now, no account.</p>
        <details className="small how-works"><summary>How this works</summary>
          <p>Keep it to yourself: you get a spot now and suggest it in your own words. Or send a link: you say where to meet and the budget, they pick a time and what they’re in the mood for, and Mallow picks a place for you both. Mallow starts with the places Google’s reviewers like for a date, then checks hours, distance and your budget. Either way it’s about an hour at one spot, and you can add more stops. After the pilot it’s $10.</p>
        </details>
      </div>
      <MeetStart />
      <PullQuote q={quoteBy('Emily S.')} />
      {/* Below the form, so it never pushes the form down. */}
      <LegendTeaser style={{ marginTop: 28 }} />
      <SiteFooter />
    </main>
  );
}
