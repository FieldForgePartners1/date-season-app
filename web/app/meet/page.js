import Brand from '../../components/Brand';
import SiteFooter from '../../components/SiteFooter';
import MeetStart from './MeetStart';

export const metadata = {
  title: 'Pick a spot for us · Mallow',
  description: 'You each share a few preferences. Mallow picks where to meet. Free, no account.',
};

export default function MeetPage() {
  return (
    <main className="wrap stack meet" id="main">
      <header className="topbar"><Brand /></header>
      <div className="stack" style={{ gap: 6 }}>
        <p className="eyebrow accent" style={{ margin: 0 }}>Pick a spot for us</p>
        <h1 style={{ margin: 0 }}>You pick the time. Mallow picks the place.</h1>
        <p className="muted" style={{ margin: 0 }}>You each share a few preferences. Mallow picks one real, open place that fits you both. Free during the pilot, no account.</p>
      </div>
      <MeetStart />
      <SiteFooter />
    </main>
  );
}
