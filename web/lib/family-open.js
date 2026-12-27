// Family plans are paused until a lawyer has reviewed the Children section of the privacy page.
// To reopen: set this to true and restore the Children text (git log -S "family plan" web/app/privacy/page.js).
// Family plans made before the pause keep working.
export const FAMILY_OPEN = false;
export const FAMILY_SOON = 'Family plans are coming soon.';

// A saved draft or old link may still carry family answers. Keep the rest, drop who's coming, and stay platonic.
export const withoutFamily = (f) => (f.family || f.buyer === 'family'
  ? { ...f, family: false, group: false, vibe: 'friends', buyer: f.buyer === 'family' ? '' : f.buyer, youngest: '', familySize: '', guests: [], again: '' } : f);
