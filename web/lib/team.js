// The team page is behind TEAM_KEY (set in Vercel). Constant-time compare.
import { timingSafeEqual, createHash } from 'node:crypto';
const h = (s) => createHash('sha256').update(String(s ?? '')).digest();
export const teamOk = (key) => !!process.env.TEAM_KEY && timingSafeEqual(h(key), h(process.env.TEAM_KEY));
