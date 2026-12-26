import { notFound } from 'next/navigation';
import { byPlannerToken, plannerView } from '../../../lib/seasons.js';
import { THEMES } from '@date-season/engine/themes';
import PlannerClient from './PlannerClient';
import ThemeVars from '../../../components/ThemeVars';
import { aiConfigured } from '../../../lib/ai.js';
import { refreshWeather } from '../../../lib/weather.js';
import { mailConfigured } from '../../../lib/mail.js';
import { autoClaim } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  const { token } = await params;
  return {
    title: 'Your plans · Mallow', robots: { index: false },
    manifest: `/p/${token}/manifest.webmanifest`, // "Add to Home Screen" opens this planner page
    appleWebApp: { capable: true, title: 'Mallow', statusBarStyle: 'default' },
    icons: { apple: '/apple-touch-icon.png?v=4' },
  };
}

export default async function PlannerPage({ params }) {
  const { token } = await params;
  const s = await byPlannerToken(token);
  if (!s) notFound();
  await autoClaim(s, 'planner');
  await refreshWeather(s);
  const theme = THEMES[s.profile.theme];
  return (
    <>
      <ThemeVars palette={theme.palette} />
      <PlannerClient token={token} initial={plannerView(s)} theme={{ id: s.profile.theme, name: theme.name, palette: theme.palette }}
        devDraft={!aiConfigured() && process.env.NODE_ENV !== 'production'} pushKey={process.env.VAPID_PUBLIC_KEY ?? null} mailOn={mailConfigured()} />
    </>
  );
}
