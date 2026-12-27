import { moveRedirects } from './lib/site.js';

/** @type {import('next').NextConfig} */
export default {
  // The engine is plain Node ESM (fs, crypto, import.meta.url): run it as-is on the server, don't bundle it.
  serverExternalPackages: ['@date-season/engine', 'web-push'],
  poweredByHeader: false,
  // Put the title and description in <head> for everyone. By default Next streams them into the body of pages that
  // read a cookie (the home page), where Google copes and simpler crawlers don't.
  htmlLimitedBots: /.*/,
  async redirects() { return moveRedirects(); },
  async headers() {
    // Nobody may frame Mallow, run scripts from another site in it, or point its forms and links elsewhere. Scripts
    // stay 'unsafe-inline' because Next writes its own inline ones into pages built ahead of time. Photo uploads go
    // straight to Vercel, so connections aren't limited here.
    const csp = ["script-src 'self' 'unsafe-inline'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"];
    if (process.env.NODE_ENV === 'development') csp[0] += " 'unsafe-eval'";
    if (process.env.VERCEL_ENV === 'preview') csp[0] += ' https://vercel.live'; // the review toolbar
    const all = [
      { key: 'Content-Security-Policy', value: csp.join('; ') },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), payment=(), microphone=(self)' }, // the mic is for talking to Mallow
    ];
    // Private links: never indexed, never leaked in the Referer header to places we link to. After `all`, so it wins.
    const priv = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Referrer-Policy', value: 'no-referrer' }];
    return [{ source: '/:path*', headers: all }, ...['/p/:path*', '/s/:path*', '/m/:path*', '/me', '/auth/:path*', '/cal/:path*'].map((source) => ({ source, headers: priv }))];
  },
};
