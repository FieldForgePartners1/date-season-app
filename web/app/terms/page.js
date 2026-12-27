import { publicPage, crumbs } from '../../lib/seo.js';
import JsonLd from '../../components/JsonLd';
import SiteHeader from '../../components/SiteHeader';
import SiteFooter from '../../components/SiteFooter';
import { CONTACT_EMAIL } from '../../lib/site.js';

export const metadata = publicPage({ path: '/terms', title: 'Pilot terms · Mallow', description: 'How the free Mallow pilot works, what we check, and what to check yourself before you go.' });

export default function Terms() {
  return (
    <main className="wrap narrow stack prose" id="main">
      <JsonLd data={crumbs('/terms', 'Pilot terms')} />
      <SiteHeader />
      <h1>How the pilot works</h1>
      <p className="muted">The plain version. Last updated December 2026.</p>
      <h2>It’s free</h2>
      <p>During the pilot, Mallow is free and we never ask for a card. If we start charging later, we’ll tell you first, and nothing will renew or charge you without you choosing it.</p>
      <h2>Plans are a starting point</h2>
      <p>Mallow plans dates from public listings and an AI model. We check opening hours where we can, but places change hours, close, sell out or change prices. Check ahead before you go, especially anything marked “to reserve”. Prices shown are estimates.</p>
      <h2>Look after each other</h2>
      <p>Only do the challenges you’re both happy to do. Skip anything that feels unsafe, uncomfortable or against a place’s rules. Favors in the favor shop are for fun: pick ones you’d both enjoy.</p>
      <h2>Be kind with what you upload</h2>
      <p>Only upload photos you have the right to share, and nothing of people who didn’t agree to be in them.</p>
      <h2>It may change</h2>
      <p>It’s a pilot: things will break and change. Tell us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
      <SiteFooter />
    </main>
  );
}
