export const AUTH_PBKDF2_ITERATIONS = 20_000;

export async function hashPassword(password: string, salt: Uint8Array): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: AUTH_PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    32,
  );
  return `pbkdf2$${AUTH_PBKDF2_ITERATIONS}$${b64(salt)}$${b64(new Uint8Array(hash))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  // parts[1..3] are `string | undefined` under strict TS + noUncheckedIndexedAccess;
  // guard explicitly to keep the check honest.
  const iter = parts[1];
  const saltB64 = parts[2];
  const hashB64 = parts[3];
  if (!iter || !saltB64 || !hashB64) return false;
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const candidate = await hashPassword(password, salt);
  return timingSafeEqual(candidate, stored);
}

function b64(arr: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i] as number);
  return btoa(binary);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
