'use client';
// Shown when a page breaks. It never says what went wrong inside, and nothing the person saved is lost.
import { useEffect } from 'react';
import Mascot from '../components/Mascot';

export default function PageError({ error, reset }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main id="main" className="wrap">
      <div className="row" style={{ alignItems: 'flex-end', gap: 16, margin: '24px 0', flexWrap: 'nowrap' }}>
        <Mascot interactive theme="valentines" mood="oops" />
        <div className="speech">Sorry. I dropped something.</div>
      </div>
      <h1>This page didn’t load</h1>
      <p className="muted" style={{ maxWidth: '50ch' }}>It’s on our side, not yours. Your plans are still saved. Try again, and if it keeps happening, come back in a few minutes.</p>
      <div className="row">
        <button type="button" className="btn" onClick={reset}>Try again</button>
        <a className="linkish" href="/">Go to the home page</a>
      </div>
    </main>
  );
}
