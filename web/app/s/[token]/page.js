import { notFound } from 'next/navigation';
import { byCoupleToken, coupleView } from '../../../lib/seasons.js';
import SeasonClient from '../../../components/SeasonClient';
import ThemeVars from '../../../components/ThemeVars';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  const { token } = await params;
  return {
    title: 'A season of secrets', robots: { index: false },
    manifest: `/s/${token}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: 'Date Season', statusBarStyle: 'default' },
    icons: { apple: '/apple-touch-icon.png' },
  };
}

export default async function SeasonPage({ params }) {
  const { token } = await params;
  const s = await byCoupleToken(token);
  if (!s || s.status !== 'live') notFound();
  const view = coupleView(s);
  return <><ThemeVars palette={view.theme.palette} /><SeasonClient token={token} initial={view} pushKey={process.env.VAPID_PUBLIC_KEY ?? null} /></>;
}
