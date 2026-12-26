import { notFound } from 'next/navigation';
import { byCoupleToken, coupleView } from '../../../lib/seasons.js';
import SeasonClient from '../../../components/SeasonClient';
import ThemeVars from '../../../components/ThemeVars';
import { refreshWeather } from '../../../lib/weather.js';
import { mailConfigured } from '../../../lib/mail.js';
import { autoClaim } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  const { token } = await params;
  return {
    title: 'Your secret plans · Mallow', robots: { index: false },
    manifest: `/s/${token}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: 'Mallow', statusBarStyle: 'default' },
    icons: { apple: '/apple-touch-icon.png?v=4' },
  };
}

export default async function SeasonPage({ params }) {
  const { token } = await params;
  const s = await byCoupleToken(token);
  if (!s || s.status !== 'live') notFound();
  await autoClaim(s, 'couple');
  await refreshWeather(s);
  const view = coupleView(s);
  return <><ThemeVars palette={view.theme.palette} surface="partner" /><SeasonClient token={token} initial={view} pushKey={process.env.VAPID_PUBLIC_KEY ?? null} mailOn={mailConfigured()} /></>;
}
