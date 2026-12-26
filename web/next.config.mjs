import { moveRedirects } from './lib/site.js';

/** @type {import('next').NextConfig} */
export default {
  // The engine is plain Node ESM (fs, crypto, import.meta.url): run it as-is on the server, don't bundle it.
  serverExternalPackages: ['@date-season/engine', 'web-push'],
  poweredByHeader: false,
  async redirects() { return moveRedirects(); },
  // Private links: never indexed, never leaked in the Referer header to places we link to.
  async headers() {
    const priv = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Referrer-Policy', value: 'no-referrer' }];
    return ['/p/:path*', '/s/:path*', '/m/:path*', '/me', '/auth/:path*', '/cal/:path*'].map((source) => ({ source, headers: priv }));
  },
};
