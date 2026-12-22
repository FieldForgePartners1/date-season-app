import { NextResponse } from 'next/server';
export const json = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const notFound = () => json({ error: 'Not found' }, 404);
export async function body(req, max = 200_000) {
  const text = await req.text();
  if (text.length > max) throw Object.assign(new Error('Too large'), { status: 413 });
  return text ? JSON.parse(text) : {};
}
