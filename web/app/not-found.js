import Mascot from '../components/Mascot';

export const metadata = { title: 'Nothing here · Mallow' };

export default function NotFound() {
  return (
    <main id="main" className="wrap">
      <div className="row" style={{ alignItems: 'flex-end', gap: 16, margin: '24px 0', flexWrap: 'nowrap' }}>
        <Mascot interactive theme="valentines" mood="oops" />
        <div className="speech">Hmm. I can't find that one.</div>
      </div>
      <h1>This link doesn't open anything</h1>
      <p className="muted" style={{ maxWidth: '50ch' }}>
        It may have been copied with a letter missing, or the dates aren't shared yet. Check the full link you were
        sent, or ask whoever planned it to send it again.
      </p>
      <a className="btn" href="/">Go to the home page</a>
    </main>
  );
}
