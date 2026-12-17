import { SignJWT, jwtVerify } from 'jose';
import { createPrismaClient } from './prisma';

export { isPremium } from './plans';

export function hasAuthEnv() {
  const missing = ['JWT_SECRET'].filter((name) => !process.env[name]);
  missing.forEach((name) => console.error(`Env kurang: ${name}`));
  return missing.length === 0;
}

const COOKIE_NAME = 'stoefl_token';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function getToken(req) {
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    return req.cookies[COOKIE_NAME];
  }

  const header = req.headers?.cookie;
  if (!header) return null;

  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === COOKIE_NAME) {
      return decodeURIComponent(value.join('='));
    }
  }

  return null;
}

export function setTokenCookie(res, token) {
  const isProduction = process.env.NODE_ENV === 'production';
  const parts = [
    `${COOKIE_NAME}=${token}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${COOKIE_MAX_AGE}`,
  ];

  if (isProduction) parts.push('Secure');

  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function issueSession(res, user) {
  const token = await new SignJWT({ id: user.id })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(new TextEncoder().encode(process.env.JWT_SECRET));
  setTokenCookie(res, token);
}

export function clearTokenCookie(res) {
  const isProduction = process.env.NODE_ENV === 'production';
  const parts = [
    `${COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
  ];

  if (isProduction) parts.push('Secure');

  res.setHeader('Set-Cookie', parts.join('; '));
}

export function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    plan: user.plan,
    planExpiresAt: user.planExpiresAt,
  };
}

export async function getUserFromRequest(req, prismaClient = null) {
  const ownsClient = !prismaClient;
  const client = prismaClient ?? (await createPrismaClient()).prisma;

  try {
    const token = getToken(req);
    if (!token) return null;

    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.JWT_SECRET),
    );
    if (!payload || !payload.id) return null;

    return await client.user.findUnique({
      where: { id: payload.id },
      select: {
        id: true,
        email: true,
        name: true,
        plan: true,
        planExpiresAt: true,
      },
    });
  } catch {
    return null;
  } finally {
    if (ownsClient) await client.$disconnect();
  }
}