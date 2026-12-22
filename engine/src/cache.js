// Where API responses are cached. Locally: engine/cache. On Vercel the code folder is read-only,
// so set ENGINE_CACHE_DIR=/tmp/engine-cache (and move to a shared store when traffic grows).
// (Built from the file path, not new URL('../cache/', import.meta.url), so bundlers leave it alone.)
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export function cacheDir(sub) {
  const base = process.env.ENGINE_CACHE_DIR || path.join(HERE, '..', 'cache');
  return pathToFileURL(path.join(base, sub) + path.sep);
}
