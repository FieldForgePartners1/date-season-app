// The logo: Mallow himself, top left on every page, in the page's theme costume.
import Mascot from './Mascot';

export default function Brand({ theme = 'valentines', palette }) {
  return (
    <a href="/" className="brand" aria-label="Mallow home">
      <span className="brand-mallow" aria-hidden="true"><Mascot theme={theme} palette={palette} label="" /></span>Mallow
    </a>
  );
}
