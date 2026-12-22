import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import Brand from '../../../components/Brand';
import MeetClient from '../../../components/MeetClient';
import { meetByToken, roleOf, meetView } from '../../../lib/meet.js';
import { mailConfigured } from '../../../lib/mail.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pick a spot for us · Mallow', robots: { index: false } };

export default async function MeetLink({ params, searchParams }) {
  const { token } = await params;
  const m = await meetByToken(token);
  if (!m) notFound();
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
  return (
    <main className="wrap stack meet" id="main">
      <header className="topbar"><Brand /></header>
      <MeetClient token={token} initial={meetView(m, roleOf(m, token))} origin={origin} fresh={(await searchParams)?.new === '1'} mailOn={mailConfigured()} />
    </main>
  );
}
