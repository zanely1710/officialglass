import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

const COOKIE_NAME = 'cineglass_family';
const SESSION_SECONDS = 24 * 60 * 60;
const json = (status, value, headers = {}) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
const signatureFor = (expiry, secret) => createHmac('sha256', secret).update(`cineglass-family:${expiry}`).digest('base64url');

export default async function handler(request) {
  if (request.method !== 'POST') return json(405, { error: 'Use POST to unlock Cineglass.' });
  const password = process.env.FAMILY_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  if (!password || !secret) return json(503, { error: 'Family access is not configured yet. Add FAMILY_PASSWORD and SESSION_SECRET to Vercel environment variables.' });

  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'Enter the family passphrase.' }); }
  const supplied = typeof body.password === 'string' ? body.password : '';
  const expectedHash = createHash('sha256').update(password).digest();
  const suppliedHash = createHash('sha256').update(supplied).digest();
  if (!supplied || !timingSafeEqual(expectedHash, suppliedHash)) return json(401, { error: 'That passphrase did not match. Try again.' });

  const expiry = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const token = `${expiry}.${signatureFor(expiry, secret)}`;
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return json(200, { ok: true, expiresAt: expiry }, { 'Set-Cookie': `${COOKIE_NAME}=${token}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; SameSite=Strict${secure}` });
}
