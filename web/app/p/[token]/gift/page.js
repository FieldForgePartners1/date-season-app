// Printable gift card for the planner: who it's for, the note, the day it opens, and a QR code to the
// partner link. Planner token only. Print it, or save it as a PDF and send it.
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import QRCode from 'qrcode';
import { byPlannerToken, giftOpensAt } from '../../../../lib/seasons.js';
import PrintButton from '../../../../components/PrintButton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Gift card · Mallow', robots: { index: false } };

export default async function GiftPrint({ params }) {
  const s = await byPlannerToken((await params).token);
  if (!s || s.status !== 'live' || s.kept || !s.gift) notFound();
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
  const url = `${origin}/s/${s.coupleToken}`;
  const svg = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#2B1A22', light: '#FFFFFF' } });
  const g = s.gift;
  const to = g.to || s.names?.partner, from = g.from || s.names?.planner;
  const at = giftOpensAt(s);
  const opens = at && at > new Date() ? at.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: s.profile.timezone || undefined }) : null;
  return (
    <main id="main" className="wrap narrow stack print-page">
      <p className="small muted no-print" style={{ margin: 0 }}>Print this, or save it as a PDF and send it. The QR code opens their Mallow page.</p>
      <article className="gift-print">
        <img src="/logo.png?v=4" alt="Mallow" width="752" height="240" className="gift-print-brand" />
        <p className="eyebrow" style={{ margin: 0 }}>A gift</p>
        <h1 style={{ margin: '4px 0 0' }}>{to ? `For ${to}` : 'For you'}</h1>
        {from && <p style={{ margin: 0 }}>from {from}</p>}
        {g.message && <blockquote className="gift-msg">{g.message}</blockquote>}
        <p style={{ margin: 0 }}>{(s.draft?.dates ?? []).filter((d) => !(s.removed ?? []).includes(d.date)).length === 1 ? 'A date, planned and hidden behind a clue.' : 'A month of dates, planned and hidden behind clues.'} {opens ? <>It opens on <b>{opens}</b>.</> : 'It’s ready now.'}</p>
        <div className="gift-qr" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="small muted" style={{ margin: 0, wordBreak: 'break-all' }}>Scan, or go to {url}</p>
      </article>
      <div className="no-print"><PrintButton /></div>
    </main>
  );
}
