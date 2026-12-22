import { redirect } from 'next/navigation';
import Brand from '../../components/Brand';
import { currentUser, myPlans } from '../../lib/auth.js';
import MeClient from './MeClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My dates · Mallow', robots: { index: false } };

export default async function Me({ searchParams }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  const { welcome } = await searchParams;
  const plans = await myPlans(user);
  return (
    <main id="main" className="wrap narrow stack">
      <header className="topbar"><Brand /><span className="small muted">{user.masked}</span></header>
      {welcome && <p className="speech" style={{ margin: 0 }}>You’re signed in. Welcome back!</p>}
      <section className="card stack">
        <h1 style={{ margin: 0 }}>My dates</h1>
        {plans.length === 0 && <p className="muted" style={{ margin: 0 }}>Nothing here yet.</p>}
        <ul className="me-list">{plans.map((p) => (
          <li key={p.path}><a href={p.path}><strong>{p.title}</strong><span className="muted small">{p.kind === 'planner' ? 'Planner page' : 'Secret dates'}</span></a></li>
        ))}</ul>
        <MeClient known={plans.map((p) => p.path)} />
        <a className="btn" href="/start" style={{ justifySelf: 'start' }}>Plan a new month</a>
      </section>
    </main>
  );
}
