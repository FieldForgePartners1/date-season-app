import Link from 'next/link';
import Brand from '../../components/Brand';
import SiteFooter from '../../components/SiteFooter';
import LoginForm from './LoginForm';
import { mailConfigured } from '../../lib/mail.js';
import { currentUser } from '../../lib/auth.js';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in · Mallow' };

export default async function Login({ searchParams }) {
  if (await currentUser()) redirect('/me');
  const { expired } = await searchParams;
  return (
    <main className="wrap narrow stack" id="main">
      <header className="topbar"><Brand /><Link className="signin-link" href="/">← Back to home</Link></header>
      <section className="card stack">
        <h1 style={{ margin: 0 }}>Sign in</h1>
        {expired && <p className="note small" role="status">That link has expired or was already used. Send a fresh one.</p>}
        <LoginForm mailOn={mailConfigured()} />
      </section>
      <p className="small" style={{ margin: 0 }}>New here? <Link href="/start">Plan your month</Link>. Free during the pilot, no card.</p>
      <SiteFooter />
    </main>
  );
}
