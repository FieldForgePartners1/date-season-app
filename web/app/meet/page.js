import Brand from '../../components/Brand';
import SiteFooter from '../../components/SiteFooter';
import MeetStart from './MeetStart';
import LegendVideo from '../../components/LegendVideo';
import { PullQuote } from '../../components/QuoteCarousel';
import { quoteBy } from '../../data/testimonials';

export const metadata = {
  title: 'Pick a spot for us · Mallow',
  description: 'Tell Mallow when, and it picks where to meet. Suggest it as your own idea, or send a link and choose together. Free during the pilot, no account.',
};

export default function MeetPage() {
  return (
    <main className="wrap stack meet" id="main">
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
      <section className="legend" aria-labelledby="lg-h" style={{ marginTop: 28 }}>
        <div>
          <p className="eyebrow" style={{ margin: 0 }}>Where Mallow comes from</p>
          <h2 id="lg-h">The legend of <em>Mallow.</em></h2>
          <p className="muted" style={{ margin: 0 }}>Twenty seconds, sound optional.</p>
        </div>
        <LegendVideo />
        <details className="small legend-words">
          <summary>Read it instead</summary>
          <p>One Christmas Eve, the last marshmallow grew two small feet. Mallow drew his first map. It was terrible. But he remembered their favorite café. Two coffees. One slice of cake. Just like their first date.</p>
        </details>
      </section>
      <SiteFooter />
    </main>
  );
}
