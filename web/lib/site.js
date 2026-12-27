// The site's own address and contact email, in one place. Moving to a new domain is a settings change
// (SITE_URL, CONTACT_EMAIL, MAIL_FROM), not a code change: see docs/DOMAIN-MOVE.md.
export const FIRST_HOST = 'mallowdates.com';
export const SITE_URL = (process.env.SITE_URL || `https://${FIRST_HOST}`).replace(/\/$/, '');
export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || `toast@${FIRST_HOST}`;

// Once SITE_URL is a new address, public pages on the first address forward to it. Private links, sign-in,
// calendars and the API are deliberately left out: they keep working where they were opened, because saved
// progress, reminders and calendar subscriptions belong to the address they were made on.
const PUBLIC_PAGES = ['/', '/start', '/how-it-works', '/meet', '/pricing', '/privacy', '/terms', '/the-legend'];
export function moveRedirects(siteUrl = SITE_URL) {
  if (new URL(siteUrl).hostname === FIRST_HOST) return [];
  return PUBLIC_PAGES.map((source) => ({
    source, has: [{ type: 'host', value: FIRST_HOST.replaceAll('.', '\\.') }], destination: siteUrl + source, permanent: true,
  }));
}
