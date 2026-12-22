/** @type {import('next').NextConfig} */
export default {
  // The engine is plain Node ESM (fs, crypto, import.meta.url): run it as-is on the server, don't bundle it.
  serverExternalPackages: ['@date-season/engine', 'web-push'],
  poweredByHeader: false,
};
