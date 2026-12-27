// Sign-in as an account picture: Mallow, floppy ears and all, in a round frame. Signed in, it smiles.
// The label shows on hover and focus, and screen readers always get it.
export default function SignInMallow({ signedIn = false }) {
  const label = signedIn ? 'My dates' : 'Sign in';
  return (
    <a className="signin-mallow" href={signedIn ? '/me' : '/login'} aria-label={label}>
      <svg viewBox="-3 7 102 102" aria-hidden="true">
        <path d="M14 58c-12-10-12-26 2-26 6 0 10 6 12 12-6 2-10 8-14 14zM82 58c12-10 12-26-2-26-6 0-10 6-12 12 6 2 10 8 14 14z" fill="#fff" stroke="#2B1A22" strokeWidth="3" />
        <path d="M48 22c22 0 30 22 30 44 0 24-14 38-30 38S18 90 18 66c0-22 8-44 30-44z" fill="#fff" stroke="#2B1A22" strokeWidth="3" />
        {signedIn
          ? <path d="M33 53q5-6 10 0M53 53q5-6 10 0" stroke="#2B1A22" strokeWidth="3" fill="none" strokeLinecap="round" />
          : <><circle cx="38" cy="52" r="5" fill="#2B1A22" /><circle cx="58" cy="52" r="5" fill="#2B1A22" /><circle cx="39.5" cy="50.5" r="1.6" fill="#fff" /><circle cx="59.5" cy="50.5" r="1.6" fill="#fff" /></>}
        {signedIn ? <path d="M40 63c2 9.5 14 9.5 16 0z" fill="#2B1A22" /> : <path d="M41 64c4 5 10 5 14 0" stroke="#2B1A22" strokeWidth="2.5" fill="none" strokeLinecap="round" />}
        <g fill="#D9466F" opacity=".45"><circle cx="31" cy="62" r="5" /><circle cx="65" cy="62" r="5" /></g>
      </svg>
      <span aria-hidden="true">{label}</span>
    </a>
  );
}
