import { notFound } from 'next/navigation';
import { byPlannerToken, coupleView } from '../../../../lib/seasons.js';
import SeasonClient from '../../../../components/SeasonClient';
import ThemeVars from '../../../../components/ThemeVars';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Preview · Mallow', robots: { index: false } };

export default async function Preview({ params }) {
  const { token } = await params;
  const s = await byPlannerToken(token);
  if (!s || !['ready', 'live'].includes(s.status) || s.kept) notFound();
  const view = coupleView(s, { preview: true });
  return <><ThemeVars palette={view.theme.palette} surface="partner" /><SeasonClient initial={view} preview backHref={`/p/${token}`} shareUrl={s.status === 'live' ? `/s/${s.coupleToken}` : null} plannerToken={s.profile.mode === 'B' ? null : token} /></>;
}
