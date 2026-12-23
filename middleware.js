import { createHmac, timingSafeEqual } from 'node:crypto';
import { next } from '@vercel/functions';

const COOKIE_NAME = 'cineglass_family';
function validSession(request) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return false;
  const cookie = (request.headers.get('cookie') || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!cookie) return false;
  const token = cookie.slice(COOKIE_NAME.length + 1);
  const separator = token.indexOf('.');
  if (separator < 1) return false;
  const expiry = token.slice(0, separator);
  const suppliedSignature = token.slice(separator + 1);
  if (!/^\d+$/.test(expiry) || Number(expiry) <= Math.floor(Date.now() / 1000)) return false;
  const expectedSignature = createHmac('sha256', secret).update(`cineglass-family:${expiry}`).digest('base64url');
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export default function middleware(request) {
  const url = new URL(request.url);
  const publicPaths = new Set(['/access', '/access.html', '/access.css', '/access.js', '/api/auth']);
  if (publicPaths.has(url.pathname)) return next();
  if (validSession(request)) return next();
  if (url.pathname.startsWith('/api/')) return Response.json({ error: 'Unlock the family site to continue.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const login = new URL('/access', request.url);
  login.searchParams.set('next', `${url.pathname}${url.search}`);
  return Response.redirect(login, 307);
}

export const config = {
  runtime: 'nodejs',
  matcher: ['/((?!favicon.ico|robots.txt).*)']
};
