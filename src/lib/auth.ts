import { createHmac, randomBytes } from 'crypto';

/**
 * The development fallback is a literal in this repository, so anyone could forge
 * a token for any account if it were ever used in production. Refuse to start
 * signing with it there instead of failing silently.
 */
const DEV_JWT_SECRET = 'khuiai-secret-jwt-key-2026';

function resolveSecret(): string {
  const configured = process.env.JWT_SECRET;
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production — refusing to use the development fallback');
  }
  return DEV_JWT_SECRET;
}

function base64urlEncode(str: string): string {
  return Buffer.from(str)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

function base64urlDecode(str: string): string {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  return Buffer.from(str, 'base64').toString('utf8');
}

export interface JWTPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

export async function signToken(payload: { userId: string; email: string }): Promise<string> {
  const header = base64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims = base64urlEncode(
    JSON.stringify({
      ...payload,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days
    })
  );
  const signature = createHmac('sha256', resolveSecret())
    .update(`${header}.${claims}`)
    .digest('base64url');
  return `${header}.${claims}.${signature}`;
}

export async function verifyToken(token: string): Promise<JWTPayload> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid token format');

  const [header, claims, signature] = parts;
  const expectedSig = createHmac('sha256', resolveSecret())
    .update(`${header}.${claims}`)
    .digest('base64url');

  if (signature !== expectedSig) throw new Error('Invalid token signature');

  const decoded = JSON.parse(base64urlDecode(claims)) as JWTPayload;
  if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
    throw new Error('Token expired');
  }
  return decoded;
}

export async function getAuthUser(request: Request): Promise<JWTPayload | null> {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7);
    return await verifyToken(token);
  } catch {
    return null;
  }
}
